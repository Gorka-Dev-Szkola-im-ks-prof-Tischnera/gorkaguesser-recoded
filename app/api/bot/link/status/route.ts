import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireBot, hashToken } from '@/lib/botAuth'
import { allowBotRead } from '@/lib/botRateLimit'

export const dynamic = 'force-dynamic'

/**
 * Has the player approved this link yet?
 *
 * The bot polls this for a minute after `/link` so it can turn its own
 * ephemeral message into a confirmation, rather than leaving the player
 * wondering whether the click worked. Unknown and expired tokens deliberately
 * answer the same way: this endpoint should not be usable to probe which tokens
 * exist.
 */
export async function GET(request: Request) {
  const denied = requireBot(request)
  if (denied) return denied
  if (!allowBotRead()) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 })

  const token = new URL(request.url).searchParams.get('token')?.trim()
  if (!token) return NextResponse.json({ error: 'MISSING_TOKEN' }, { status: 400 })

  try {
    const link = await prisma.discordLinkRequest.findUnique({
      where: { tokenHash: hashToken(token) },
      select: {
        consumedAt: true,
        expiresAt: true,
        user: { select: { username: true } },
      },
    })

    if (!link) return NextResponse.json({ status: 'expired' })
    if (link.consumedAt && link.user) {
      return NextResponse.json({ status: 'linked', username: link.user.username })
    }
    if (link.expiresAt.getTime() < Date.now()) return NextResponse.json({ status: 'expired' })

    return NextResponse.json({ status: 'pending' })
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}
