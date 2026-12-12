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
 *
 * Two error messages reach the client's `connect_error`:
 *   AUTH_UNAUTHORIZED  no session, a bad token, a banned or deleted account
 *   AUTH_UNAVAILABLE   the account lookup itself failed (a busy pool of 3, a
 *                      DB restart). Transient: the client retries with backoff.
 * socket.io-client does not reconnect by itself after a middleware error, so
 * the distinction is what lets the client tell "come back later" from "log in".
 */
export const AUTH_UNAUTHORIZED = 'unauthorized'
export const AUTH_UNAVAILABLE = 'auth_unavailable'

export async function authenticateSocket(
  socket: VersusSocket,
  next: (err?: ExtendedError) => void,
): Promise<void> {
  let userId: number
  try {
    const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
    if (!secret) return next(new Error(AUTH_UNAUTHORIZED))

    // Only the cookie header is handed over. getToken also reads an
    // Authorization: Bearer header, and a malformed one makes it throw
    // (GHSA-xmf8-cvqr-rfgj); the socket has no use for bearer tokens anyway.
    const cookie = socket.handshake.headers.cookie
    if (typeof cookie !== 'string' || !cookie) return next(new Error(AUTH_UNAUTHORIZED))
    const req = { headers: new Headers({ cookie }) }
    const token =
      (await getToken({ req, secret, secureCookie: true })) ??
      (await getToken({ req, secret, secureCookie: false }))

    userId = token?.id ? parseInt(String(token.id), 10) : NaN
    if (!Number.isSafeInteger(userId)) return next(new Error(AUTH_UNAUTHORIZED))
  } catch {
    return next(new Error(AUTH_UNAUTHORIZED))
  }

  // Re-read the account: the JWT can outlive a ban or a rename.
  let user: { id: number; username: string; isBanned: boolean; mutedUntil: Date | null; showOnline: boolean; invitePolicy: string } | null
  try {
    // The presence switches ride along: no second query per handshake.
    user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true, isBanned: true, mutedUntil: true, showOnline: true, invitePolicy: true },
    })
  } catch {
    return next(new Error(AUTH_UNAVAILABLE))
  }
  if (!user || user.isBanned) return next(new Error(AUTH_UNAUTHORIZED))

  socket.data.userId = user.id
  socket.data.username = user.username
  socket.data.mutedUntil = user.mutedUntil ? user.mutedUntil.getTime() : null
  socket.data.muteCheckedAt = Date.now()
  socket.data.showOnline = user.showOnline
  socket.data.invitePolicy = user.invitePolicy
  next()
}
