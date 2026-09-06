import { randomBytes } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { hashToken } from '@/lib/botAuth'

/**
 * The single-use tokens that carry a proven identity from the OIDC callback
 * into NextAuth.
 *
 * By the time the callback has exchanged the code and read userinfo it knows
 * exactly which account is signing in, but it cannot mint a session: with the
 * JWT strategy only a provider's `authorize` can, and `authorize` receives
 * nothing but the credentials object. So the callback writes a ticket and hands
 * the plaintext to `signIn('gorkaapi', { ticket })`, and the provider trades it
 * back for a user id, in-process, microseconds later.
 *
 * A ticket is a bearer credential for a whole session, which is why it lives
 * two minutes, is single use, and is stored only as a SHA-256, the same
 * treatment the Discord link tokens get in `lib/bot/linkRequests.ts`. Nothing
 * ever logs one.
 */

/**
 * Two minutes. The ticket is created and spent inside one request, so this is
 * sized for a slow database round trip and nothing else.
 */
export const TICKET_TTL_MS = 120_000

/**
 * Mint a ticket for an already-authenticated user.
 *
 * Sweeps expired rows on the way in. This app has no cron and no scheduler, and
 * this is the only thing that writes the table, so the write path is also the
 * only place a sweep can live. Consumed rows are swept too rather than kept:
 * unlike the Discord consent flow there is no double-submit to make idempotent,
 * and the consuming update already refuses anything past `expiresAt`.
 */
export async function createLoginTicket(userId: number): Promise<string> {
  await prisma.gorkaApiLoginTicket.deleteMany({
    where: { OR: [{ expiresAt: { lt: new Date() } }, { userId, consumedAt: null }] },
  })

  const token = randomBytes(32).toString('base64url')

  await prisma.gorkaApiLoginTicket.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt: new Date(Date.now() + TICKET_TTL_MS),
    },
  })

  return token
}

/**
 * Spend a ticket and return whose it was, or null when it is unknown, already
 * spent or expired.
 *
 * The claim is a single conditional UPDATE rather than a read followed by a
 * write, so two simultaneous presentations of the same ticket cannot both win:
 * whichever transaction sets `consumedAt` first makes the other one match zero
 * rows. A `findUnique` then `update` would have a window between them wide
 * enough to mint two sessions from one ticket.
 */
export async function consumeLoginTicket(token: string): Promise<number | null> {
  if (!token) return null

  const tokenHash = hashToken(token)

  const claimed = await prisma.gorkaApiLoginTicket.updateMany({
    where: { tokenHash, consumedAt: null, expiresAt: { gt: new Date() } },
    data: { consumedAt: new Date() },
  })
  if (claimed.count !== 1) return null

  const ticket = await prisma.gorkaApiLoginTicket.findUnique({
    where: { tokenHash },
    select: { userId: true },
  })
  return ticket?.userId ?? null
}
