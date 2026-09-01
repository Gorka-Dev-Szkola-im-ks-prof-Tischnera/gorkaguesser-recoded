import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireBot } from '@/lib/botAuth'
import { allowLinkStart } from '@/lib/botRateLimit'
import { ownerOfDiscordId, purgeExpiredLinks, startLink } from '@/lib/bot/linkRequests'

export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  // Discord snowflakes are numeric strings; 17-20 digits today, with room left.
  discordId: z.string().regex(/^\d{15,25}$/),
  discordTag: z.string().max(64).default(''),
})

/** Mint a one-time consent URL for the bot's `/link` command. */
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

    const existing = await ownerOfDiscordId(discordId)
    if (existing) {
      return NextResponse.json(
        { error: 'ALREADY_LINKED', username: existing.username },
        { status: 409 },
      )
    }

    // The write path is the only place a sweep can live — no cron exists here.
    await purgeExpiredLinks()

    const link = await startLink(discordId, discordTag)

    return NextResponse.json(
      { token: link.token, url: link.url, expiresAt: link.expiresAt.toISOString() },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}
