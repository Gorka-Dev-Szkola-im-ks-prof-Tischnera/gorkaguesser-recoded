import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { DEVICE_COOKIE } from '@/lib/accountSignals'

// '/lern-map' is public deliberately: its audience is a new student who does
// not have an account yet and is trying to find their form room. Gating that
// behind a sign-up is the opposite of what the feature is for.
//
// '/api/bot/' is here for the opposite reason to everything else on this list:
// not because it is open, but because the check below is the wrong shape for it.
// The Gorek Discord bot is a machine caller with no session cookie, so it would
// take the 307 to /login and get an HTML page where it expected JSON — a failure
// that reads as an API bug rather than a routing one. Those routes carry their
// own bearer check instead (`requireBot` in lib/botAuth.ts), which fails closed
// when BOT_API_TOKEN is unset. Skipping this branch also spares them the live
// isBanned/emailVerified read below, which means nothing for a bot and is pure
// pressure on a connection pool capped at three.
//
// '/api/game/panorama/' is public because the logged-out guest game renders
// spheres through it. It is not an open door either: the path IS an encrypted,
// expiring token naming one panorama, so decrypting it is the authorisation.
// See lib/panoramaToken.ts.
//
// The trailing slash on both is load-bearing, for the reason spelled out above
// PUBLIC_EXACT: this list matches with startsWith(), so a bare '/api/bot' would
// also unlock any future '/api/bot-something' the moment somebody adds one. The
// request path is normalised of its own trailing slash before matching, so
// '/api/bot/health' still hits.
const PUBLIC_PATHS = ['/login', '/register', '/terms', '/privacy', '/cookies', '/dostepnosc', '/guest-game', '/banned', '/api/auth', '/api/health', '/api/bot/', '/api/game/guest', '/api/game/guest-panoramas', '/api/game/panorama/', '/forgot-password', '/reset-password', '/confirm-email', '/changelog', '/regulamin', '/verify-required', '/api/auth/send-verify', '/verify-email', '/lern-map', '/api/lern-map']

// Browsable-by-guests routes, matched EXACTLY (never by prefix). These sit above
// protected children — '/api/shop' as a prefix would also unlock /api/shop/buy —
// so they must not join PUBLIC_PATHS, which matches with startsWith().
//
// '/gorkaapi/done' is the landing page of the GorkaAPI popup, and it has to be
// public because the case it exists for is the one where there is no session:
// a login that failed, or one whose cookie the browser has not yet been handed.
// Redirecting it to /login would leave the popup showing a login form and the
// opener waiting forever for a result nobody sent. The page carries no data of
// its own, only the query string the callback put there.
const PUBLIC_EXACT = ['/branding', '/shop', '/leaderboard', '/search', '/api/shop', '/api/leaderboard', '/api/seasons', '/api/search', '/gorkaapi/done']

// Public read-only *sub*-trees. The trailing slash matters: '/profile/' opens
// '/profile/someone' (another player's public card) while leaving '/profile'
// — your own editable account page — behind auth. Both routes below are
// GET-only and expose the same fields the public leaderboard already shows.
//
// '/versus/' is the same idiom and it fixes a real bug: /versus/<code> is the
// only route in the app with its own OpenGraph card, and it was auth-gated, so
// every Discord or Messenger unfurl of an invite link followed the 307 to
// /login and previewed the generic site card instead. The trailing slash is
// load-bearing — '/versus' in PUBLIC_PATHS would open the entire lobby, because
// that list matches with startsWith().
const PUBLIC_PREFIX = ['/profile/', '/api/users/', '/versus/']

// Mutating endpoints that stay behind auth no matter what the lists above say.
// Checked before any public match, so a future prefix slip cannot open them.
const ALWAYS_PROTECTED = ['/api/shop/buy', '/api/shop/equip', '/api/shop/unequip', '/api/shop/daily-free']

const ADMIN_PATHS = ['/admin', '/api/admin']
// Paths accessible even after grace period expires (soft-lock bypass)
const VERIFY_BYPASS = ['/verify-required', '/api/auth', '/api/profile/email', '/api/auth/send-verify']

/**
 * Hand every browser a random device id (`gg_did`), once. It is an anti-abuse
 * cookie: lib/accountSignals.ts stores an HMAC of it next to the account that
 * played, so a moderator can see two accounts sharing one browser. It carries
 * nothing about the person and is listed on /cookies as a necessary cookie.
 */
function withDeviceId(request: NextRequest, response: NextResponse): NextResponse {
  if (!request.cookies.has(DEVICE_COOKIE)) {
    response.cookies.set(DEVICE_COOKIE, crypto.randomUUID(), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 400 * 86_400,
    })
  }
  return response
}

export async function proxy(request: NextRequest) {
  const res = await route(request)
  // Static files and Next internals skip it: they never reach a game route.
  return request.nextUrl.pathname.includes('.') ? res : withDeviceId(request, res)
}

async function route(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl

  // Root landing page is always public
  if (pathname === '/') return NextResponse.next()

  // Normalise a trailing slash so '/api/shop/' cannot dodge the exact match
  const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname

  // Purchase / equip / claim endpoints are never public
  const alwaysProtected = ALWAYS_PROTECTED.some((p) => path === p || path.startsWith(`${p}/`))

  // Allow public paths
  if (
    !alwaysProtected &&
    (PUBLIC_EXACT.includes(path) ||
      PUBLIC_PREFIX.some((p) => path.startsWith(p)) ||
      PUBLIC_PATHS.some((p) => path.startsWith(p)))
  ) {
    return NextResponse.next()
  }

  // Allow static files and Next.js internals
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.startsWith('/panoramas') ||
    pathname.startsWith('/maps') ||
    pathname.startsWith('/avatars') ||
    pathname.includes('.')
  ) {
    return NextResponse.next()
  }

  const session = await auth()

  if (!session) {
    const loginUrl = new URL('/login', request.url)
    // The query string is part of the destination, not decoration. '/link/discord'
    // without its ?token= is a dead page, so signing in mid-flow has to come back
    // to the whole URL. The login page only follows same-origin relative paths
    // (app/(auth)/login/page.tsx), so carrying the search along opens nothing.
    loginUrl.searchParams.set('callbackUrl', `${pathname}${request.nextUrl.search}`)
    return NextResponse.redirect(loginUrl)
  }

  // Real-time checks for ban and email grace period (JWT may be stale)
  const userId = parseInt(session.user.id)
  if (!isNaN(userId)) {
    const dbUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { isBanned: true, emailVerified: true, createdAt: true },
    })
    if (dbUser?.isBanned) {
      return NextResponse.redirect(new URL('/banned', request.url))
    }
    if (dbUser && !dbUser.emailVerified) {
      const daysElapsed = (Date.now() - dbUser.createdAt.getTime()) / 86_400_000
      if (daysElapsed >= 3 && !VERIFY_BYPASS.some((p) => pathname.startsWith(p))) {
        return NextResponse.redirect(new URL('/verify-required', request.url))
      }
    }
  }

  // Admin-only paths (moderators may access panorama editing)
  if (ADMIN_PATHS.some((p) => pathname.startsWith(p)) && !session.user.isAdmin) {
    const modAllowed = session.user.isModerator && (
      pathname === '/admin' || pathname.startsWith('/api/admin/panoramas')
    )
    if (!modAllowed) return NextResponse.redirect(new URL('/', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
