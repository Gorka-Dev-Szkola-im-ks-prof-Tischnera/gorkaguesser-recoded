import type { ExtendedError } from 'socket.io'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/prisma'
import type { VersusSocket } from './io'

/**
 * Socket.IO handshake authentication.
 *
 * Socket.IO is attached straight to the Node http server in server.ts, so its
 * requests never pass through proxy.ts or `auth()`. Before this middleware the
 * handlers took `data.username` from the client and paid coins, gems, XP and
 * rating to whatever account that named: anyone with a script could play as
 * any leaderboard name. Identity now comes only from the NextAuth session
 * cookie the browser already sends with the same-origin handshake, and the
 * handlers read `socket.data.userId` / `socket.data.username`.
 *
 * Sessions are JWTs (auth.config.ts). Over HTTPS the cookie is
 * `__Secure-authjs.session-token`, on plain http `authjs.session-token`; both
 * are tried because the scheme the browser saw is not visible here behind the
 * TLS-terminating proxy.
 */
export async function authenticateSocket(
  socket: VersusSocket,
  next: (err?: ExtendedError) => void,
): Promise<void> {
  try {
    const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
    if (!secret) return next(new Error('unauthorized'))

    // Only the cookie header is handed over. getToken also reads an
    // Authorization: Bearer header, and a malformed one makes it throw
    // (GHSA-xmf8-cvqr-rfgj); the socket has no use for bearer tokens anyway.
    const cookie = socket.handshake.headers.cookie
    if (typeof cookie !== 'string' || !cookie) return next(new Error('unauthorized'))
    const req = { headers: new Headers({ cookie }) }
    const token =
      (await getToken({ req, secret, secureCookie: true })) ??
      (await getToken({ req, secret, secureCookie: false }))

    const userId = token?.id ? parseInt(String(token.id), 10) : NaN
    if (!Number.isSafeInteger(userId)) return next(new Error('unauthorized'))

    // Re-read the account: the JWT can outlive a ban or a rename.
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true, isBanned: true },
    })
    if (!user || user.isBanned) return next(new Error('unauthorized'))

    socket.data.userId = user.id
    socket.data.username = user.username
    next()
  } catch {
    next(new Error('unauthorized'))
  }
}
