import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { GorkaApiDisplay, GorkaApiIntent } from './types'

/**
 * The cookie that carries one in-flight GorkaAPI authorization across the round
 * trip to the provider.
 *
 * Everything the callback needs is in here rather than in a server-side table:
 * the PKCE verifier it has to present, the `state` it has to compare, and the
 * intent, return path and popup bookkeeping it has to honour on the way out.
 * A table would mean a row per abandoned login and a sweeper to delete them;
 * the browser already holds exactly one of these per flow and throws it away
 * for us.
 *
 * Signed, not encrypted, which is the same trade `lib/panoramaToken.ts` refused
 * for panorama ids and accepts here: nothing in this payload is a secret from
 * the person holding the cookie. The verifier is theirs, the state is theirs,
 * and reading either tells them nothing they did not already know. What must
 * not happen is the browser EDITING it, most of all swapping `userId` to link
 * someone else's account, and an HMAC is what stops that.
 *
 * The path is scoped to `/api/auth/gorkaapi`, so it is never sent to the rest
 * of the site, and `sameSite: 'lax'` is required rather than optional: the
 * callback arrives as a cross-site top-level GET from the provider, and
 * `strict` would withhold the cookie on exactly that request.
 */

export const FLOW_COOKIE_NAME = 'gg_gorkaapi_oidc'

/**
 * Thirty minutes, matched by the cookie's own `maxAge`, and taken from
 * GorkaAPI: an authorization request there stays resumable for exactly that
 * long, so nothing this cookie is waiting for can outlive it either.
 *
 * It was ten, which was enough for a student who already had a school account
 * and only had to type a password. A student who does not have one creates it
 * inside the popup, and that means waiting on a verification mail and finding
 * a six digit code in the school webmail. The flow that came back after all
 * that then died on our own doorstep, with a "session expired" for a sign-in
 * that had in fact just succeeded.
 */
const FLOW_MAX_AGE_MS = 30 * 60_000

export interface GorkaApiFlow {
  v: 1
  state: string
  verifier: string
  intent: GorkaApiIntent
  userId?: number
  returnTo: string
  display: GorkaApiDisplay
  run: string
  iat: number
}

let cachedSecret: string | null = null

function secret(): string {
  if (cachedSecret) return cachedSecret
  const configured = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  if (configured) {
    cachedSecret = configured
    return cachedSecret
  }
  // NextAuth already refuses to run in production without a secret, so this is
  // a development box. A per-process secret keeps the flow working; it simply
  // means a restart mid-login invalidates the cookie.
  console.warn('[gorkaapi] AUTH_SECRET is not set, using a per-process signing key')
  cachedSecret = randomBytes(32).toString('base64url')
  return cachedSecret
}

function mac(body: string): string {
  return createHmac('sha256', secret()).update(body).digest('base64url')
}

/** `base64url(json).hmac`, the cookie value. */
export function signFlow(flow: GorkaApiFlow): string {
  const body = Buffer.from(JSON.stringify(flow), 'utf8').toString('base64url')
  return `${body}.${mac(body)}`
}

function isFlow(value: unknown): value is GorkaApiFlow {
  if (typeof value !== 'object' || value === null) return false
  const flow = value as Record<string, unknown>
  return (
    flow.v === 1 &&
    typeof flow.state === 'string' &&
    typeof flow.verifier === 'string' &&
    (flow.intent === 'login' || flow.intent === 'link') &&
    (flow.userId === undefined || typeof flow.userId === 'number') &&
    typeof flow.returnTo === 'string' &&
    (flow.display === 'popup' || flow.display === 'redirect') &&
    typeof flow.run === 'string' &&
    typeof flow.iat === 'number'
  )
}

/**
 * The payload inside a cookie value, or null when it is missing, forged,
 * malformed or older than the half hour above.
 *
 * The age check duplicates the cookie's `maxAge` on purpose. `maxAge` is a
 * request the browser is trusted to honour, and a caller that is not a browser
 * is not obliged to: without this, a cookie captured once would keep a `state`
 * and a verifier alive forever.
 */
export function readFlow(raw: string | undefined): GorkaApiFlow | null {
  if (!raw) return null

  const dot = raw.indexOf('.')
  if (dot <= 0) return null

  const body = raw.slice(0, dot)
  const given = Buffer.from(raw.slice(dot + 1), 'base64url')
  const expected = Buffer.from(mac(body), 'base64url')
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null

  let parsed: unknown
  try {
    parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
  } catch {
    return null
  }
  if (!isFlow(parsed)) return null

  if (!Number.isFinite(parsed.iat) || Date.now() - parsed.iat > FLOW_MAX_AGE_MS) return null

  return parsed
}

/** Cookie attributes for `cookies().set(...)`, on both the set and the clear. */
export function flowCookieOptions(): {
  httpOnly: boolean
  sameSite: 'lax'
  secure: boolean
  path: string
  maxAge: number
} {
  return {
    httpOnly: true,
    sameSite: 'lax',
    // Local development is plain http, and a `secure` cookie would simply never
    // be stored there, breaking the flow with no visible cause.
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth/gorkaapi',
    maxAge: FLOW_MAX_AGE_MS / 1000,
  }
}
