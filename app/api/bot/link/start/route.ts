import { randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireBot, hashToken } from '@/lib/botAuth'
import { allowLinkStart } from '@/lib/botRateLimit'
import { absoluteUrl } from '@/lib/siteUrl'

export const dynamic = 'force-dynamic'

/** How long a player has to click the link and approve it. */
const TTL_MS = 15 * 60_000

const bodySchema = z.object({
  // Discord snowflakes are numeric strings; 17-20 digits today, with room left.
  discordId: z.string().regex(/^\d{15,25}$/),
  discordTag: z.string().max(64).default(''),
})

/**
 * Mint a one-time consent URL for `/link`.
 *
 * The bot is the only party that can prove which Discord account is asking, and
 * the website is the only party that can prove which GorkaGuesser account is
 * asking. This token is the handoff between those two proofs — which is why it
 * is short-lived, single-use, and stored only as a hash.
 */
export async function POST(request: Request) {
  const denied = requireBot(request)
  if (denied) return denied

  try {
    const parsed = bodySchema.safeParse(await request.json())
    if (!parsed.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })
    const { discordId, discordTag } = parsed.data

    if (!allowLinkStart(discordId)) {
      return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 })
    }

    const existing = await prisma.user.findUnique({
      where: { discordId },
      select: { username: true },
    })
    if (existing) {
      return NextResponse.json(
        { error: 'ALREADY_LINKED', username: existing.username },
        { status: 409 },
      )
    }

    // Drop this account's older pending requests. Leaving them live would mean
    // a stale link in an old ephemeral message still works.
    await prisma.discordLinkRequest.deleteMany({ where: { discordId, consumedAt: null } })

    const token = randomBytes(32).toString('base64url')
    const expiresAt = new Date(Date.now() + TTL_MS)

    await prisma.discordLinkRequest.create({
      data: { tokenHash: hashToken(token), discordId, discordTag, expiresAt },
    })

    return NextResponse.json({
      token,
      url: absoluteUrl(`/link/discord?token=${encodeURIComponent(token)}`),
      expiresAt: expiresAt.toISOString(),
    })
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}
