import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { createNotification } from '@/lib/notifications'
import { requireSameOrigin } from '@/lib/originCheck'
import { consumeLink, findLinkByToken, ownerOfDiscordId } from '@/lib/bot/linkRequests'

export const dynamic = 'force-dynamic'

const bodySchema = z.object({ token: z.string().min(1).max(200) })

/**
 * The player's half of the Discord link handshake.
 *
 * Session-gated and deliberately NOT under /api/bot: the bot must not be able
 * to complete a link on someone's behalf. It proves the Discord side by minting
 * the token; this route proves the GorkaGuesser side by requiring the cookie.
 *
 * That cookie is also why the origin check comes first. Without it, an attacker
 * could run `/link` for their OWN Discord account, put the resulting token on a
 * page, and have any logged-in visitor's browser bind the attacker's Discord to
 * the visitor's GorkaGuesser account — a silent identity swap the victim would
 * only notice when their own `/link` started failing. The JSON content type
 * happens to force a CORS preflight today, but that is a side effect of the
 * request shape, not a control, and it disappears the moment anything adds a
 * CORS header.
 */
export async function POST(request: Request) {
  const wrongOrigin = requireSameOrigin(request)
  if (wrongOrigin) return wrongOrigin

  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)

  try {
    const parsed = bodySchema.safeParse(await request.json())
    if (!parsed.success) return NextResponse.json({ error: 'Nieprawidłowy kod' }, { status: 400 })

    const link = await findLinkByToken(parsed.data.token)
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

    const owner = await ownerOfDiscordId(link.discordId)
    if (owner && owner.id !== userId) {
      return NextResponse.json(
        { error: `To konto Discord należy już do gracza ${owner.username}` },
        { status: 409 },
      )
    }

    await consumeLink(link.id, userId, link.discordId, link.discordTag)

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
