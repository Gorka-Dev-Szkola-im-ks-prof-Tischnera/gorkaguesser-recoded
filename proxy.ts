import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { DEVICE_COOKIE } from '@/lib/accountSignals'
import { NOINDEX_HEADER, siteNoindex } from '@/lib/siteIndexing'

// '/lern-map' is public deliberately: its audience is a new student who does
// not have an account yet and is trying to find their form room. Gating that
// behind a sign-up is the opposite of what the feature is for.
//
// '/api/bot/' is here for the opposite reason to everything else on this list:
// not because it is open, but because the check below is the wrong shape for it.
// The Gorek Discord bot is a machine caller with no session cookie, so it would
// take the 307 to /login and get an HTML page where it expected JSON: a failure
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
// protected children: '/api/shop' as a prefix would also unlock /api/shop/buy,
// so they must not join PUBLIC_PATHS, which matches with startsWith().
//
// '/gorkaapi/done' is the landing page of the GorkaAPI popup, and it has to be
// public because the case it exists for is the one where there is no session:
// a login that failed, or one whose cookie the browser has not yet been handed.
// Redirecting it to /login would leave the popup showing a login form and the
// opener waiting forever for a result nobody sent. The page carries no data of
// its own, only the query string the callback put there.
//
// '/contact' and '/api/contact' are public because every legal page, the
// footer and /verify-required send logged-out visitors there, and the form was
// always written for guests (name + e-mail). Exact, so the thread routes under
// /api/contact/threads stay behind auth. The API route checks the rest itself:
// GET still needs a session, and a guest POST needs a Turnstile token on top
// of the per-IP rate limit.
//
// '/jak-grac', '/tryby', '/faq' and '/o-nas' are the player guides in
// app/(public)/(site)/: plain content pages with no children, so exact.
//
// '/api/coin' is the GorkaCoin offer in the shop (what it costs, how many are
// left), which guests see too. Exact, because ordering one and taking the order
// back are its children (/api/coin/order, /api/coin/cancel) and need an account.
// '/sezony' lists the seasons for everybody; the player's own numbers in it are
// only there when somebody is signed in.
const PUBLIC_EXACT = ['/branding', '/shop', '/sezony', '/leaderboard', '/search', '/api/shop', '/api/coin', '/api/leaderboard', '/api/seasons', '/api/search', '/gorkaapi/done', '/contact', '/api/contact', '/jak-grac', '/tryby', '/faq', '/o-nas']

// Public read-only *sub*-trees. The trailing slash matters: '/profile/' opens
// '/profile/someone' (another player's public card) while leaving '/profile'
// (your own editable account page) behind auth. Both routes below are
// GET-only and expose the same fields the public leaderboard already shows.
//
// '/versus/' is the same idiom and it fixes a real bug: /versus/<code> is the
// only route in the app with its own OpenGraph card, and it was auth-gated, so
// every Discord or Messenger unfurl of an invite link followed the 307 to
// /login and previewed the generic site card instead. The trailing slash is
// load-bearing: '/versus' in PUBLIC_PATHS would open the entire lobby, because
// that list matches with startsWith().
const PUBLIC_PREFIX = ['/profile/', '/api/users/', '/versus/']

// Mutating endpoints that stay behind auth no matter what the lists above say.
// Checked before any public match, so a future prefix slip cannot open them.
const ALWAYS_PROTECTED = ['/api/shop/buy', '/api/shop/equip', '/api/shop/unequip', '/api/shop/daily-free']

const ADMIN_PATHS = ['/admin', '/api/admin']
// The parts of the admin area a moderator may open: the admin home, panorama
// editing, the Eksploruj map editor and its walk links ("Połączenia"). Matched
// as a whole path segment, so '/admin/lern-map' never opens a sibling such as
// '/admin/lern-mapx'. This only lets the request through: every route handler
// still checks the role itself (requireAdminOrMod or requireAdmin).
const MOD_EXACT = ['/admin']
const MOD_PREFIX = ['/api/admin/panoramas', '/admin/lern-map', '/api/admin/lern-map', '/api/admin/panorama-links']
// Every top-level page segment under app/ (route groups stripped). A guest on
// an address outside this list gets a real 404 instead of the /login
// redirect, which crawlers read as a soft 404. Fail-closed on purpose: a new
// top-level page missing here answers guests with a 404, never with the page.
// Regenerate with:
//   find app -name 'page.ts*' | sed -E 's#^app/##; s#\([^)]*\)/##g; s#/?page\.tsx?$##' | cut -d/ -f1 | sort -u
//
// Old addresses (/prywatnosc, /kontakt, /nowosci, /o-grze, /monety, /referrals)
// are not here and need not be: the redirects in next.config.ts run before
// this proxy (Next's order is config headers, config redirects, then Proxy),
// so those requests are answered with a 307 and never reach route() below.
const PAGE_SEGMENTS = new Set([
  '', 'admin', 'banned', 'branding', 'changelog', 'confirm-email', 'contact', 'cookies', 'dostepnosc', 'earn',
  'faq', 'forgot-password', 'game', 'gorkaapi', 'guest-game', 'home', 'jak-grac', 'klasy', 'leaderboard', 'lern-map',
  'level-rewards', 'link', 'login', 'moderate', 'o-nas', 'privacy', 'profile', 'puzzle', 'queue',
  'register', 'regulamin', 'reset-password', 'search', 'sezony', 'shop', 'submit-location', 'tryby', 'verify-email',
  'verify-required', 'versus', 'znajomi',
])

/** An internal path no route answers: rewriting to it renders app/not-found.tsx with a 404. */
const NOT_FOUND_PATH = '/__nie-ma-takiej-strony'

function notFoundRewrite(request: NextRequest): NextResponse {
  return NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url))
}

/**
 * '/profile/<nick>' for a nick nobody has (or a banned account, treated the
 * same, as the metadata does): a real 404. The page loads the profile in the
 * browser and inside a streaming boundary, so by the time it knows, the 200
 * is already sent; a broken escape such as '%E0%A4%A' used to be a 500.
 */
async function missingProfile(path: string): Promise<boolean> {
  const m = /^\/profile\/([^/]+)$/.exec(path)
  if (!m) return false
  let username: string
  try {
    username = decodeURIComponent(m[1])
  } catch {
    return true
  }
  if (!username || username.length > 64 || /[\u0000-\u001f]/.test(username)) return true
  const user = await prisma.user.findUnique({ where: { username }, select: { isBanned: true } })
  return !user || user.isBanned
}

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
  // A test deploy (SITE_NOINDEX=1) tells crawlers to drop every URL, pages,
  // images and API answers alike. See lib/siteIndexing.ts.
  if (siteNoindex()) res.headers.set('X-Robots-Tag', NOINDEX_HEADER)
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
    if (await missingProfile(path)) return notFoundRewrite(request)
    return NextResponse.next()
  }

  // Allow static files and Next.js internals
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.startsWith('/panoramas') ||
    pathname.startsWith('/maps') ||
    pathname.startsWith('/avatars') ||
    // A file from public/. Never an API route: '/api/quests/12.0/claim' would walk past the ban check below.
    (pathname.includes('.') && !pathname.startsWith('/api/'))
  ) {
    return NextResponse.next()
  }

  const session = await auth()

  if (!session) {
    // /home is the game's main menu, and guests get it too: the same screen
    // with the account-only modes locked and a "Zaloguj szkolnym kontem" on
    // each (app/(app)/home/page.tsx renders that variant when there is no
    // session). Opened HERE rather than in PUBLIC_EXACT on purpose: the public
    // lists return before the ban and e-mail-grace checks below, and a signed-in
    // player who is banned or past the grace period must still be sent away
    // from the menu.
    if (path === '/home') return NextResponse.next()

    // A guest who follows a "Zagraj" link (or an old bookmark) to the solo
    // game gets the guest game in place, not a login wall. A rewrite, not a
    // redirect: the address bar keeps /game, so signing in later and
    // reloading lands in the real solo game.
    if (path === '/game') {
      return NextResponse.rewrite(new URL('/guest-game', request.url))
    }
    // No page lives here at all: a real 404, not a trip to /login.
    if (!path.startsWith('/api/') && !PAGE_SEGMENTS.has(path.split('/')[1] ?? '')) {
      return notFoundRewrite(request)
    }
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

  // Admin-only paths (moderators may reach the MOD_* parts listed above)
  if (ADMIN_PATHS.some((p) => pathname.startsWith(p)) && !session.user.isAdmin) {
    const modAllowed = session.user.isModerator && (
      MOD_EXACT.includes(path) ||
      // '/api/admin/panoramas' keeps its old bare-prefix match.
      pathname.startsWith('/api/admin/panoramas') ||
      MOD_PREFIX.some((p) => path === p || path.startsWith(`${p}/`))
    )
    if (!modAllowed) return NextResponse.redirect(new URL('/', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
