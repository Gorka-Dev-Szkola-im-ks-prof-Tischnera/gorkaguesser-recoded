import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireBot } from '@/lib/botAuth'
import { allowBotRead } from '@/lib/botRateLimit'

export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  discordId: z.string().regex(/^\d{15,25}$/),
})

/**
 * Disconnect a Discord account from whatever GorkaGuesser account holds it.
 *
 * Unlinking is allowed from Discord alone, with no website round-trip, on
 * purpose: the person holding the Discord account is the one being identified,
 * and they should always be able to stop being identified. Linking needs both
 * proofs; letting go needs only one.
 */
export async function POST(request: Request) {
  const denied = requireBot(request)
  if (denied) return denied
  if (!allowBotRead()) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 })

  try {
    const parsed = bodySchema.safeParse(await request.json())
    if (!parsed.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })
    const { discordId } = parsed.data

    const user = await prisma.user.findUnique({
      where: { discordId },
      select: { id: true, username: true },
    })
    if (!user) return NextResponse.json({ error: 'NOT_LINKED' }, { status: 404 })

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { discordId: null, discordTag: null, discordLinkedAt: null },
      }),
      prisma.discordLinkRequest.deleteMany({ where: { discordId } }),
    ])

    return NextResponse.json({ ok: true, username: user.username })
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}
