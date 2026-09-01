import { randomBytes } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { hashToken } from '@/lib/botAuth'
import { absoluteUrl } from '@/lib/siteUrl'

/**
 * The single-use tokens behind the Discord link handshake.
 *
 * The bot can prove which Discord account is asking; only a signed-in session
 * on the website can prove which GorkaGuesser account agrees. A link request is
 * the handoff between those two proofs, which is why it is short-lived, single
 * use, and stored only as a hash — reading this table gives an attacker nothing
 * to click.
 */

/** How long a player has to open the link and approve it. */
export const LINK_TTL_MS = 15 * 60_000

export interface MintedLink {
  token: string
  url: string
  expiresAt: Date
}

/**
 * Delete expired, unapproved requests.
 *
 * This app has no cron and no scheduler, and `startLink` is the only thing that
 * writes this table — so the write path is also the only place a sweep can
 * live. Without it the table only ever grows: a request is deleted when the
 * SAME Discord account starts a new link, and never otherwise, so every
 * abandoned link from every account accumulates forever.
 *
 * Approved rows are kept deliberately. Deleting them would turn a
 * double-submitted consent form into a second, still-open request rather than
 * the no-op it should be.
 */
export async function purgeExpiredLinks(): Promise<void> {
  await prisma.discordLinkRequest.deleteMany({
    where: { expiresAt: { lt: new Date() }, consumedAt: null },
  })
}

/** Which GorkaGuesser account holds this Discord ID, if any. */
export function ownerOfDiscordId(discordId: string) {
  return prisma.user.findUnique({ where: { discordId }, select: { id: true, username: true } })
}

/**
 * Mint a consent URL. Drops this account's older pending requests first — a
 * stale link sitting in an old ephemeral Discord message should not still work.
 */
export async function startLink(discordId: string, discordTag: string): Promise<MintedLink> {
  await prisma.discordLinkRequest.deleteMany({ where: { discordId, consumedAt: null } })

  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + LINK_TTL_MS)

  await prisma.discordLinkRequest.create({
    data: { tokenHash: hashToken(token), discordId, discordTag, expiresAt },
  })

  return {
    token,
    url: absoluteUrl(`/link/discord?token=${encodeURIComponent(token)}`),
    expiresAt,
  }
}

/** Resolve a plaintext token to its request row, or null if there is none. */
export function findLinkByToken(token: string) {
  return prisma.discordLinkRequest.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      discordId: true,
      discordTag: true,
      consumedAt: true,
      expiresAt: true,
      userId: true,
      user: { select: { username: true } },
    },
  })
}

/**
 * Bind the Discord account to the player and close the request, in one
 * transaction, clearing any other pending request for the same Discord account
 * on the way out.
 */
export function consumeLink(linkId: number, userId: number, discordId: string, discordTag: string) {
  const now = new Date()
  return prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { discordId, discordTag, discordLinkedAt: now },
    }),
    prisma.discordLinkRequest.update({
      where: { id: linkId },
      data: { userId, consumedAt: now },
    }),
    prisma.discordLinkRequest.deleteMany({ where: { discordId, consumedAt: null } }),
  ])
}

/**
 * Disconnect whatever account holds this Discord ID.
 *
 * Unlinking needs only the Discord side, with no website round-trip: the person
 * holding the Discord account is the one being identified by it, and they
 * should always be able to stop. Linking needs both proofs; letting go needs
 * one.
 */
export async function revokeLink(discordId: string): Promise<{ username: string } | null> {
  const user = await ownerOfDiscordId(discordId)
  if (!user) return null

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { discordId: null, discordTag: null, discordLinkedAt: null },
    }),
    prisma.discordLinkRequest.deleteMany({ where: { discordId } }),
  ])

  return { username: user.username }
}
