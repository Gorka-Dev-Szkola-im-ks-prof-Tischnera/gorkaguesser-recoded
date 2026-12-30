import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { planGrant, type Granted } from '@/lib/grants'
import { currentSeason } from '@/lib/season'
import { summariseDrops, type Drop } from '@/lib/chestRoll'

export const dynamic = 'force-dynamic'

const schema = z.object({ openingId: z.int32().positive() })

/**
 * Bank a rolled chest. Phase two of two.
 *
 * The loot was decided and stored by `open`; this only credits what is already
 * on the row, so replaying it cannot pay twice and cannot pay something other
 * than what was rolled.
 */
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = Number(session.user.id)

  const body = schema.safeParse(await request.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: 'Nie wskazano skrzynki' }, { status: 400 })

  const opening = await prisma.chestOpening.findUnique({
    where: { id: body.data.openingId },
    include: { user: { select: { isBanned: true } } },
  })
  if (!opening || opening.userId !== userId) {
    return NextResponse.json({ error: 'Nie znaleziono skrzynki' }, { status: 404 })
  }
  if (opening.user.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })
  if (opening.collectedAt) {
    return NextResponse.json({ error: 'Nagroda już odebrana' }, { status: 409 })
  }

  let drops: Drop[]
  try {
    drops = JSON.parse(opening.loot) as Drop[]
  } catch {
    return NextResponse.json({ error: 'Uszkodzona zawartość skrzynki' }, { status: 500 })
  }

  const { coins, gems, xp, itemIds } = summariseDrops(drops)

  // Chest payouts are deliberately UNBOOSTED, see lib/grants.ts. Boosting them
  // would reward stockpiling chests and opening them all under one potion.
  // XP from a chest also earns battle-pass points.
  const grant = planGrant(userId, { coins, gems, xp }, await currentSeason())

  let after: Granted
  try {
    const [, row] = await prisma.$transaction([
      // `collectedAt: null` in the where is the double-credit guard: a
      // concurrent second request finds no row and Prisma throws P2025.
      prisma.chestOpening.update({
        where: { id: opening.id, collectedAt: null },
        data: { collectedAt: new Date() },
      }),
      grant.op,
      ...itemIds.map((itemId) =>
        prisma.userInventory.upsert({
          where: { userId_itemId: { userId, itemId } },
          create: { userId, itemId, quantity: 1 },
          update: { quantity: { increment: 1 } },
        }),
      ),
    ])
    after = grant.read(row)
  } catch (err) {
    if (err instanceof Error && (err as { code?: string }).code === 'P2025') {
      return NextResponse.json({ error: 'Nagroda już odebrana' }, { status: 409 })
    }
    console.error('[chest collect]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }

  return NextResponse.json({
    drops,
    coins: grant.coins,
    gems: grant.gems,
    xp: grant.xp,
    leveledUp: after.levelsGained > 0,
    newLevel: after.level,
  })
}
