import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { hashToken } from '@/lib/botAuth'
import { createNotification } from '@/lib/notifications'

export const dynamic = 'force-dynamic'

const bodySchema = z.object({ token: z.string().min(1).max(200) })

/**
 * The player's half of the Discord link handshake.
 *
 * Session-gated and deliberately NOT under /api/bot: the bot must not be able
 * to complete a link on someone's behalf. It proves the Discord side by minting
 * the token; this route proves the GorkaGuesser side by requiring the cookie.
 */
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)

  try {
    const parsed = bodySchema.safeParse(await request.json())
    if (!parsed.success) return NextResponse.json({ error: 'Nieprawidłowy kod' }, { status: 400 })

    const tokenHash = hashToken(parsed.data.token)
    const link = await prisma.discordLinkRequest.findUnique({
      where: { tokenHash },
      select: { id: true, discordId: true, discordTag: true, consumedAt: true, expiresAt: true, userId: true },
    })

    if (!link) return NextResponse.json({ error: 'Kod jest nieprawidłowy' }, { status: 404 })

    // Re-submitting the same consent is a no-op rather than an error: a double
    // click on the button should not read as a failure.
    if (link.consumedAt) {
      return link.userId === userId
        ? NextResponse.json({ ok: true, discordTag: link.discordTag })
        : NextResponse.json({ error: 'Ten kod został już wykorzystany' }, { status: 409 })
    }

    if (link.expiresAt.getTime() < Date.now()) {
      return NextResponse.json({ error: 'Kod wygasł — użyj /link ponownie' }, { status: 410 })
    }

    const owner = await prisma.user.findUnique({
      where: { discordId: link.discordId },
      select: { id: true, username: true },
    })
    if (owner && owner.id !== userId) {
      return NextResponse.json(
        { error: `To konto Discord należy już do gracza ${owner.username}` },
        { status: 409 },
      )
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: {
          discordId: link.discordId,
          discordTag: link.discordTag,
          discordLinkedAt: new Date(),
        },
      }),
      prisma.discordLinkRequest.update({
        where: { id: link.id },
        data: { userId, consumedAt: new Date() },
      }),
      // Any other pending request for the same Discord account is now moot.
      prisma.discordLinkRequest.deleteMany({
        where: { discordId: link.discordId, consumedAt: null },
      }),
    ])

    // Outside the transaction on purpose: a notification that fails to write
    // must not roll back a link the player already confirmed.
    await createNotification(
      userId,
      'discord',
      '🔗 Konto Discord połączone',
      `Twoje konto jest teraz połączone z ${link.discordTag || link.discordId}. Użyj /stats na Discordzie.`,
    ).catch(() => {})

    return NextResponse.json({ ok: true, discordTag: link.discordTag })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
