import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { checkRateLimit, createRateLimitStore, clientIp } from '@/lib/rateLimit'
import { SITE_URL, absoluteUrl } from '@/lib/siteUrl'
import { buildAuthorizeUrl } from '@/lib/gorkaapi/client'
import { getGorkaApiConfig } from '@/lib/gorkaapi/config'
import { getDiscovery } from '@/lib/gorkaapi/discovery'
import { GorkaApiError } from '@/lib/gorkaapi/errors'
import { FLOW_COOKIE_NAME, flowCookieOptions, signFlow } from '@/lib/gorkaapi/flowCookie'
import { createPkce, createState } from '@/lib/gorkaapi/pkce'
import { safeReturnTo } from '@/lib/gorkaapi/returnTo'
import { DONE_PATH } from '@/lib/gorkaapi/types'
import type { GorkaApiErrorCode } from '@/lib/gorkaapi/types'
import { isReferralCode } from '@/features/auth/referralCode'
import { REFERRAL_COOKIE_NAME, referralCookieOptions } from '../_shared/referral'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Ten starts a minute per IP. A start is cheap for us but expensive for the
// provider (a discovery fetch plus an authorization request), and nobody
// legitimately opens the login popup ten times in a minute.
const startRateLimit = createRateLimitStore()
const START_LIMIT = 10
const START_WINDOW_MS = 60 * 1000

/**
 * Did this navigation start on one of our own pages?
 *
 * `Sec-Fetch-Site` is the only header that answers this for a top-level GET.
 * A navigation a foreign page started reports `cross-site`; one our own page
 * started reports `same-origin`. `none` means the player typed the URL or used
 * a bookmark, which is not an attack but is also not the flow, so it is
 * refused along with everything else.
 *
 * `Referer` is the fallback for a browser too old to send the header at all,
 * and it is compared against the configured origins rather than against
 * anything in the request, for the reason spelled out in `lib/originCheck.ts`:
 * `Host` is the caller's to set.
 */
function startedHere(request: NextRequest): boolean {
  const site = request.headers.get('sec-fetch-site')
  if (site) return site === 'same-origin'

  const referer = request.headers.get('referer')
  if (!referer) return false
  try {
    return new URL(referer).origin === new URL(SITE_URL).origin
  } catch {
    return false
  }
}

/**
 * Every field is validated with `.catch()` rather than a single all-or-nothing
 * `safeParse`. One malformed parameter must not discard the others: `run` in
 * particular is what lets the opener recognise the answer to its own attempt,
 * so a bad `display` value has to leave it intact.
 */
const querySchema = z.object({
  intent: z.enum(['login', 'link']).catch('login'),
  run: z.string().regex(/^[A-Za-z0-9-]{8,64}$/).catch(''),
  display: z.enum(['popup', 'redirect']).catch('popup'),
  /**
   * `register` asks GorkaAPI to open on its sign-up screen instead of the login
   * one (its authorize endpoint keeps `screen` as an extra parameter). Only the
   * /register intro sends it; it changes the first page shown and nothing else.
   */
  screen: z.enum(['register']).optional().catch(undefined),
  /** A referral code to credit if this login creates the account. */
  ref: z.string().refine(isReferralCode).optional().catch(undefined),
})

/**
 * Begin the GorkaAPI authorization code flow.
 *
 * This handler is almost always loaded inside a popup, which is why it never
 * answers with JSON, not even on a failure it could describe perfectly well as
 * a 503. A popup showing a raw JSON body is a dead end for the player: there is
 * no UI in it, nothing to close it, and the opener is left waiting for a
 * message that will never arrive. So every outcome, success or failure, is a
 * 302: either onward to the provider, or straight to the done page, which
 * knows how to report the code and close itself.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const query = querySchema.parse({
    intent: params.get('intent'),
    run: params.get('run'),
    display: params.get('display'),
    screen: params.get('screen') ?? undefined,
    ref: params.get('ref') ?? undefined,
  })
  // `safeReturnTo` is the validator for this parameter; wrapping it in zod as
  // well would only restate its rules in a second place.
  const returnTo = safeReturnTo(params.get('returnTo'))

  const done = (code: GorkaApiErrorCode) => {
    // `absoluteUrl`, not `new URL(DONE_PATH, request.url)`. This app runs
    // behind a custom server (server.ts) with a proxy in front, and inside a
    // route handler `request.url` is the origin Next itself is listening on,
    // `https://localhost:3000`, not the one the browser asked for. Middleware
    // resolves it correctly, which is why proxy.ts can use it and this cannot.
    // Building the redirect from it sent the popup to localhost and dead-ended
    // the whole flow in production, while looking perfectly correct in
    // development, where the two origins happen to be the same string.
    const url = new URL(absoluteUrl(DONE_PATH))
    url.searchParams.set('intent', query.intent)
    url.searchParams.set('status', 'error')
    url.searchParams.set('code', code)
    url.searchParams.set('run', query.run)
    url.searchParams.set('display', query.display)
    url.searchParams.set('returnTo', returnTo)
    return noStore(NextResponse.redirect(url, 302))
  }

  const ip = clientIp(request.headers)
  if (!checkRateLimit(startRateLimit, ip, START_LIMIT, START_WINDOW_MS)) {
    return done('rate_limited')
  }

  // Read lazily, never at module scope: a deploy without the variables must
  // still build, and this route must still answer.
  if (!getGorkaApiConfig()) return done('disabled')

  // Linking attaches an identity to an account that already exists, so the
  // account has to be named by a session, not by anything in the query string.
  // The id is carried in the signed flow cookie and compared again in the
  // callback, so a session that changes mid-flow cannot land on the wrong row.
  let userId: number | undefined
  if (query.intent === 'link') {
    // Linking is a state change authorised by the session cookie alone, and it
    // is a GET, so `requireSameOrigin` cannot help: a browser sends no Origin
    // on a top-level navigation. Without this check a page the attacker
    // controls could point the victim's window here and have their own school
    // identity silently attached to the victim's account, which is worse than
    // it sounds because a linked `sub` is then a way in to that account. Since
    // GorkaAPI skips consent for first-party apps, that whole sequence is one
    // navigation with nothing for the victim to click.
    //
    // `Sec-Fetch-Site` is the header that actually answers the question a
    // top-level GET cannot: every browser that supports it reports
    // `cross-site` for a navigation started by another origin and
    // `same-origin` for one started by our own page. Browsers too old to send
    // it fall back to a Referer comparison, and a request with neither is
    // refused rather than trusted, because the legitimate caller is always a
    // click on /profile.
    if (!startedHere(request)) return done('session_mismatch')

    const session = await auth()
    if (!session?.user?.id) return done('session_mismatch')
    userId = parseInt(session.user.id)
    if (isNaN(userId)) return done('session_mismatch')
  }

  const state = createState()
  const { verifier, challenge } = createPkce()

  let authorizeUrl: string
  try {
    authorizeUrl = buildAuthorizeUrl(await getDiscovery(), { state, challenge })
    // Linking is always "sign in to the school account you already have", so
    // the sign-up screen is only ever asked for on a login.
    if (query.screen === 'register' && query.intent === 'login') {
      const url = new URL(authorizeUrl)
      url.searchParams.set('screen', 'register')
      authorizeUrl = url.toString()
    }
  } catch (error) {
    console.error('gorkaapi: start failed to build the authorize URL', error)
    return done(error instanceof GorkaApiError ? error.code : 'provider_down')
  }

  const response = noStore(NextResponse.redirect(authorizeUrl, 302))
  response.cookies.set(
    FLOW_COOKIE_NAME,
    signFlow({
      v: 1,
      state,
      verifier,
      intent: query.intent,
      userId,
      returnTo,
      display: query.display,
      run: query.run,
      iat: Date.now(),
    }),
    flowCookieOptions(),
  )

  // The referral code rides in its own cookie (see _shared/referral.ts). Only
  // for a login, and only when one of our own pages started it: a foreign page
  // that sends a visitor here must not be able to pick who gets credited for
  // their sign-up. Without a code the cookie is left alone, so a code parked by
  // an earlier attempt in this browser (the player went back and tried again)
  // still applies.
  if (query.intent === 'login' && query.ref && startedHere(request)) {
    response.cookies.set(REFERRAL_COOKIE_NAME, query.ref, referralCookieOptions())
  }
  return response
}

function noStore(response: NextResponse): NextResponse {
  response.headers.set('Cache-Control', 'no-store')
  return response
}
