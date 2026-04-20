import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

const PUBLIC_PATHS = ['/login', '/register', '/terms', '/privacy', '/guest-game', '/banned', '/api/auth', '/api/health', '/api/game/guest', '/api/game/guest-panoramas', '/forgot-password', '/reset-password', '/confirm-email', '/changelog', '/regulamin']
const ADMIN_PATHS = ['/admin', '/api/admin']

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Allow public paths
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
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
    loginUrl.searchParams.set('callbackUrl', pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Real-time ban check (JWT may be stale)
  const userId = parseInt(session.user.id)
  if (!isNaN(userId)) {
    const dbUser = await prisma.user.findUnique({ where: { id: userId }, select: { isBanned: true } })
    if (dbUser?.isBanned) {
      return NextResponse.redirect(new URL('/banned', request.url))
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
