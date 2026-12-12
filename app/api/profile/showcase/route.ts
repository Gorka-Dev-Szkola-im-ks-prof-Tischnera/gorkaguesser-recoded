import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { requireSameOrigin } from '@/lib/originCheck'
import { BADGE_IDS, SHOWCASE_MAX, parseShowcase, type ShowcaseEntry } from '@/lib/badges'
import { invalidateBadges, loadBadges } from '@/lib/badgesServer'

/**
 * PUT /api/profile/showcase: the up to three badges or owned cosmetics the
 * player pins on their profile (User.showcase), in order.
 *
 * Body: { entries: [{ kind: 'badge', id: 'streak_30' } | { kind: 'item', id: 123 }] }
 *
 * Every entry is checked against what the player has right now: a badge they
 * earned or were granted, an active item in their inventory. Anything else is
 * refused (400) rather than silently dropped, so the editor can say why. The
 * profile re-checks on read too, so a later sale or revoke just drops out.
 */

export const dynamic = 'force-dynamic'

const Entry = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('badge'), id: z.enum(BADGE_IDS) }),
  z.object({ kind: z.literal('item'), id: z.number().int().positive() }),
])
const Body = z.object({ entries: z.array(Entry).max(SHOWCASE_MAX) })

export async function PUT(request: Request) {
  const wrongOrigin = requireSameOrigin(request)
  if (wrongOrigin) return wrongOrigin
  const session = await auth()
  const userId = Number.parseInt(session?.user?.id ?? '', 10)
  if (!Number.isInteger(userId) || userId <= 0) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = Body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Nieprawidłowe dane' }, { status: 400 })
  // Drops repeats, keeps the order.
  const entries: ShowcaseEntry[] = parseShowcase(parsed.data.entries)

  try {
    const itemIds = entries.flatMap((e) => (e.kind === 'item' ? [e.id] : []))
    const wantsBadges = entries.some((e) => e.kind === 'badge')
    // A badge granted a moment ago must count: read it fresh.
    if (wantsBadges) invalidateBadges(userId)
    const [badges, owned] = await Promise.all([
      wantsBadges ? loadBadges([userId]).then((m) => new Set(m.get(userId) ?? [])) : Promise.resolve(new Set<string>()),
      itemIds.length === 0
        ? Promise.resolve(new Set<number>())
        : prisma.userInventory
            .findMany({ where: { userId, itemId: { in: itemIds }, item: { isActive: true } }, select: { itemId: true } })
            .then((rows) => new Set(rows.map((r) => r.itemId))),
    ])

    for (const e of entries) {
      if (e.kind === 'badge' && !badges.has(e.id)) {
        return NextResponse.json({ error: 'Nie masz jeszcze tej odznaki' }, { status: 400 })
      }
      if (e.kind === 'item' && !owned.has(e.id)) {
        return NextResponse.json({ error: 'Tego przedmiotu nie ma w Twoim plecaku' }, { status: 400 })
      }
    }

    await prisma.user.update({ where: { id: userId }, data: { showcase: entries } })
    return NextResponse.json({ entries })
  } catch (err) {
    console.error('[profile showcase PUT]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
