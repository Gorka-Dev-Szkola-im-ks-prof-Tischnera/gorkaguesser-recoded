import { cookies } from 'next/headers'
import { unstable_rethrow } from 'next/navigation'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { AuthError } from 'next-auth'
import { auth, signIn } from '@/lib/auth'
import { checkRateLimit, createRateLimitStore, clientIp } from '@/lib/rateLimit'
import { linkAccount, resolveLoginUser } from '@/lib/gorkaapi/accounts'
import { exchangeCode, fetchUserinfo } from '@/lib/gorkaapi/client'
import { getGorkaApiConfig } from '@/lib/gorkaapi/config'
import { getDiscovery } from '@/lib/gorkaapi/discovery'
import { GorkaApiError } from '@/lib/gorkaapi/errors'
import { FLOW_COOKIE_NAME, flowCookieOptions, readFlow } from '@/lib/gorkaapi/flowCookie'
import type { GorkaApiFlow } from '@/lib/gorkaapi/flowCookie'
import { createLoginTicket } from '@/lib/gorkaapi/tickets'
import { DONE_PATH } from '@/lib/gorkaapi/types'
import { absoluteUrl } from '@/lib/siteUrl'
import type { GorkaApiErrorCode } from '@/lib/gorkaapi/types'
import { prisma } from '@/lib/prisma'
import {
  REFERRAL_COOKIE_NAME,
  applyReferral,
  readReferralCookie,
  referralCookieOptions,
} from '../_shared/referral'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Twice the start limit: a single successful login is one start and one
// callback, but a provider that retries or a player who reloads the callback
// URL produces callbacks without starts.
const callbackRateLimit = createRateLimitStore()
const CALLBACK_LIMIT = 20
const CALLBACK_WINDOW_MS = 60 * 1000

/**
 * The provider's half of the flow: turn the authorization code into either a
 * session or a link, and send the browser to the done page either way.
 *
 * Like `start`, this handler only ever answers with a 302 to the done page. It
 * is loaded in the popup, so an error body would strand the player and leave
 * the opener waiting for a message nobody is going to send.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  // Read before the rate-limit check, not after. The cookie carries `run`, and
  // without it the done page broadcasts a result the opener will discard as
  // belonging to somebody else's attempt, so even a rate-limited callback has to
  // know it. Verifying an HMAC costs nothing worth protecting from.
  const jar = await cookies()
  const raw = jar.get(FLOW_COOKIE_NAME)?.value
  const flow = readFlow(raw)

  const done = (status: 'ok' | 'error', code?: GorkaApiErrorCode) =>
    doneRedirect(request, flow, status, code)

  const ip = clientIp(request.headers)
  if (!checkRateLimit(callbackRateLimit, ip, CALLBACK_LIMIT, CALLBACK_WINDOW_MS)) {
    return done('error', 'rate_limited')
  }

  // `readFlow` collapses "forged" and "too old" into the same null, so the two
  // codes are told apart by whether the browser sent a cookie at all. A cookie
  // that arrived and was rejected is almost always one the player left sitting
  // on the provider's login screen past the flow's half hour.
  if (!raw) return done('error', 'no_flow')
  if (!flow) return done('error', 'expired')

  // Before the code, before the error parameter, before anything else that came
  // back on this request: an attacker who can make the browser follow a link
  // gets to choose every other query parameter, and `state` is the only one
  // they cannot forge.
  if (params.get('state') !== flow.state) return done('error', 'state_mismatch')

  const config = getGorkaApiConfig()
  if (!config) return done('error', 'disabled')

  // RFC 9207. When the provider identifies itself, a response minted by a
  // different issuer is exactly as illegitimate as a mismatched state, and is
  // reported the same way.
  const issuer = params.get('iss')
  if (issuer && issuer !== config.issuer) return done('error', 'state_mismatch')

  const oauthError = params.get('error')
  if (oauthError) {
    console.warn(`gorkaapi: provider refused the authorization request (${oauthError})`)
    return done('error', oauthError === 'access_denied' ? 'access_denied' : 'unknown')
  }

  const code = params.get('code')
  if (!code) return done('error', 'unknown')

  try {
    const discovery = await getDiscovery()
    const tokens = await exchangeCode(discovery, code, flow.verifier)
    const claims = await fetchUserinfo(discovery, tokens.access_token)

    if (flow.intent === 'link') {
      // The session is re-read here rather than trusted from the cookie alone:
      // the cookie proves which account started the flow, the session proves
      // which account is finishing it, and a link is only safe when they agree.
      const session = await auth()
      const sessionUserId = session?.user?.id ? parseInt(session.user.id) : NaN
      if (!flow.userId || isNaN(sessionUserId) || sessionUserId !== flow.userId) {
        return done('error', 'session_mismatch')
      }

      await linkAccount(flow.userId, claims)
      return done('ok')
    }

    // A referral only counts for an account this very login creates, so look
    // before `resolveLoginUser` whether the identity is already known. Only
    // when there is a code to apply: everyone else skips the extra read.
    const referral = readReferralCookie(jar.get(REFERRAL_COOKIE_NAME)?.value)
    const knownBefore = referral
      ? (await prisma.gorkaApiLink.findUnique({ where: { sub: claims.sub }, select: { id: true } })) !== null
      : true

    const userId = await resolveLoginUser(claims)
    if (referral && !knownBefore) await applyReferral(userId, referral)

    const ticket = await createLoginTicket(userId)

    try {
      // The session cookie is minted here, not on the done page. NextAuth's
      // server-side `signIn` writes it through `cookies()`, and Next merges the
      // cookies a route handler set into whatever response it returns, so the
      // 302 below carries the `Set-Cookie` with it.
      //
      // `redirect: false` matters twice over: it keeps `signIn` from throwing a
      // redirect of its own, and it leaves us in control of where the browser
      // goes, which has to be the done page so the popup can report and close.
      await signIn('gorkaapi', { ticket, redirect: false })
    } catch (error) {
      // A redirect thrown by Next is control flow, not a failure: rethrow it
      // untouched rather than reporting it to the player as a broken login.
      unstable_rethrow(error)
      if (error instanceof AuthError) {
        console.error('gorkaapi: the login ticket was refused by NextAuth', error.type)
        return done('error', 'ticket_invalid')
      }
      throw error
    }

    return done('ok')
  } catch (error) {
    unstable_rethrow(error)
    if (error instanceof GorkaApiError) {
      console.error(`gorkaapi: callback failed (${error.code})`, error.message)
      return done('error', error.code)
    }
    console.error('gorkaapi: callback failed', error)
    return done('error', 'unknown')
  }
}

/**
 * The single exit from this handler, so that clearing the flow cookie cannot be
 * forgotten on one path. The cookie is single-use by design: it holds a PKCE
 * verifier and a state, and leaving either behind after the code has been spent
 * turns a one-shot secret into a replayable one.
 */
function doneRedirect(
  request: NextRequest,
  flow: GorkaApiFlow | null,
  status: 'ok' | 'error',
  code?: GorkaApiErrorCode,
): NextResponse {
  // `absoluteUrl`, not `new URL(DONE_PATH, request.url)`: inside a route
  // handler behind this app's custom server, `request.url` names the origin
  // Next is listening on rather than the one the browser asked for. See the
  // longer note in the start route.
  const url = new URL(absoluteUrl(DONE_PATH))
  url.searchParams.set('intent', flow?.intent ?? 'login')
  url.searchParams.set('status', status)
  if (code) url.searchParams.set('code', code)
  url.searchParams.set('run', flow?.run ?? '')
  url.searchParams.set('display', flow?.display ?? 'popup')
  url.searchParams.set('returnTo', flow?.returnTo ?? '/')

  const response = NextResponse.redirect(url, 302)
  response.headers.set('Cache-Control', 'no-store')
  // Expired rather than deleted, and with the same attributes it was written
  // with: a Set-Cookie whose path does not match the original clears nothing.
  response.cookies.set(FLOW_COOKIE_NAME, '', { ...flowCookieOptions(), maxAge: 0 })
  // The referral code has had its one chance: it was applied to a new account
  // or it never will be. A sign-in that failed and is retried from an invite
  // page parks it again on the next start.
  if (request.cookies.has(REFERRAL_COOKIE_NAME)) {
    response.cookies.set(REFERRAL_COOKIE_NAME, '', { ...referralCookieOptions(), maxAge: 0 })
  }
  return response
}
