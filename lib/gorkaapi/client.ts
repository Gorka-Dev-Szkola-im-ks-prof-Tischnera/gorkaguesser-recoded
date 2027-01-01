import { z } from 'zod'
import { GORKAAPI_SCOPE, requireGorkaApiConfig } from './config'
import type { GorkaApiDiscovery } from './discovery'
import { GorkaApiError } from './errors'

/**
 * The three HTTP calls that make up the authorization code flow.
 *
 * Nothing in here logs a code, a verifier, an access token or an id token. The
 * only things worth logging when this fails are the HTTP status and the OAuth
 * `error` field, and those are the only things logged: a stack trace with a
 * live authorization code in it is a credential sitting in the log drain.
 */

const TOKEN_TIMEOUT_MS = 10_000

/** The claims GorkaAPI issues for `openid profile email class`. */
export interface GorkaApiClaims {
  sub: string
  username?: string
  displayName?: string
  /** Missing, together with `email_verified`, when the school account was made through Librus. */
  email?: string
  email_verified?: boolean
  class?: string | null
  /** Librus confirmed the class this school year. False when the student typed it in, and when the provider does not know the claim yet. */
  class_verified: boolean
  role?: string
  graduated?: boolean
}

const claimsSchema = z.object({
  sub: z.string().min(1),
  username: z.string().optional(),
  displayName: z.string().optional(),
  email: z.string().optional(),
  email_verified: z.boolean().optional(),
  class: z.string().nullish(),
  class_verified: z.boolean().default(false),
  role: z.string().optional(),
  graduated: z.boolean().optional(),
})

const tokenSchema = z.object({
  access_token: z.string().min(1),
  id_token: z.string().optional(),
  token_type: z.string(),
  expires_in: z.number().optional(),
})

/**
 * HTTP Basic with both halves percent-encoded, which is what RFC 6749 §2.3.1
 * asks for and what node-oidc-provider expects. A client secret containing a
 * `:` or a `+` is decoded as something else entirely without it.
 */
function basicAuthHeader(clientId: string, clientSecret: string): string {
  const pair = `${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`
  return `Basic ${Buffer.from(pair).toString('base64')}`
}

/** The OAuth `error` field of a failed response, for the log line. */
async function oauthError(response: Response): Promise<string> {
  try {
    const body = await response.json()
    const error = (body as { error?: unknown })?.error
    return typeof error === 'string' ? error : 'unknown'
  } catch {
    return 'unparseable'
  }
}

/** Where to send the browser to start the flow. */
export function buildAuthorizeUrl(
  d: GorkaApiDiscovery,
  args: { state: string; challenge: string },
): string {
  const { clientId, redirectUri } = requireGorkaApiConfig()

  const url = new URL(d.authorization_endpoint)
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('scope', GORKAAPI_SCOPE)
  url.searchParams.set('state', args.state)
  url.searchParams.set('code_challenge', args.challenge)
  url.searchParams.set('code_challenge_method', 'S256')
  return url.toString()
}

/**
 * Trade the authorization code for tokens.
 *
 * `verifier` is the PKCE verifier from the flow cookie. It is typed optional
 * only so that a caller written against an older signature still compiles; the
 * provider rejects a token request without it, so omitting it fails the flow.
 */
export async function exchangeCode(
  d: GorkaApiDiscovery,
  code: string,
  verifier?: string,
): Promise<{ access_token: string; id_token?: string; token_type: string; expires_in?: number }> {
  const { clientId, clientSecret, redirectUri } = requireGorkaApiConfig()

  if (!verifier) {
    console.error('gorkaapi: token exchange attempted without a PKCE verifier')
    throw new GorkaApiError('token_exchange_failed', 'missing code_verifier')
  }

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
    code_verifier: verifier,
  })

  let response: Response
  try {
    response = await fetch(d.token_endpoint, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        accept: 'application/json',
        authorization: basicAuthHeader(clientId, clientSecret),
      },
      body: body.toString(),
      signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
    })
  } catch (err) {
    console.error('gorkaapi: token endpoint unreachable')
    throw new GorkaApiError('token_exchange_failed', 'token endpoint unreachable', { cause: err })
  }

  if (!response.ok) {
    console.error('gorkaapi: token exchange rejected', response.status, await oauthError(response))
    throw new GorkaApiError('token_exchange_failed', `token endpoint responded ${response.status}`)
  }

  let parsed
  try {
    parsed = tokenSchema.safeParse(await response.json())
  } catch (err) {
    throw new GorkaApiError('token_exchange_failed', 'token response is not JSON', { cause: err })
  }
  if (!parsed.success) {
    console.error('gorkaapi: token response is malformed')
    throw new GorkaApiError('token_exchange_failed', 'token response is malformed')
  }

  return parsed.data
}

/** The player's claims, as the provider is willing to release them. */
export async function fetchUserinfo(
  d: GorkaApiDiscovery,
  accessToken: string,
): Promise<GorkaApiClaims> {
  let response: Response
  try {
    response = await fetch(d.userinfo_endpoint, {
      cache: 'no-store',
      headers: {
        accept: 'application/json',
        authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
    })
  } catch (err) {
    console.error('gorkaapi: userinfo endpoint unreachable')
    throw new GorkaApiError('userinfo_failed', 'userinfo endpoint unreachable', { cause: err })
  }

  if (!response.ok) {
    console.error('gorkaapi: userinfo rejected', response.status, await oauthError(response))
    throw new GorkaApiError('userinfo_failed', `userinfo responded ${response.status}`)
  }

  let parsed
  try {
    parsed = claimsSchema.safeParse(await response.json())
  } catch (err) {
    throw new GorkaApiError('userinfo_failed', 'userinfo response is not JSON', { cause: err })
  }
  if (!parsed.success) {
    console.error('gorkaapi: userinfo response is malformed')
    throw new GorkaApiError('userinfo_failed', 'userinfo response is malformed')
  }

  // `class` arrives as null for anyone without one (staff, graduates), and
  // `nullish()` also lets it be absent; both mean the same thing downstream.
  return { ...parsed.data, class: parsed.data.class ?? null }
}
