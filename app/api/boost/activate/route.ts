import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

/*
 * Use one boost item from the player's inventory.
 *
 * A boost is two columns per currency on User (xpBoostActiveUntil +
 * xpBoostMultiplier, and the same for coins); /api/game/finish and the versus
 * payout read them when paying out. XP and coin boosts run side by side, but
 * only one boost per currency is active at a time, so the stacking rules
 * below decide whether a new item extends, replaces or is refused.
 */

const schema = z.object({
  itemId: z.number().int().positive(),
})

interface BoostSpec {
  field: 'xp' | 'coins'
  multiplier: number
  durationMs: number
}

interface BoostItemConfig {
  name: string
  boostKind: string | null
  boostMultiplier: number | null
  boostDurationMs: number | null
}

/**
 * What activating this item does.
 *
 * Prefers the `boost*` columns on ShopItem. The name match below is the legacy
 * path, kept only for rows seeded before those columns existed: it is why
 * renaming a shop item used to make every copy of it permanently
 * un-activatable, with the item still sitting in the player's backpack.
 */
function resolveBoost(item: BoostItemConfig): BoostSpec | null {
  if (
    (item.boostKind === 'xp' || item.boostKind === 'coins') &&
    item.boostMultiplier != null &&
    item.boostDurationMs != null &&
    item.boostMultiplier > 1 &&
    item.boostDurationMs > 0
  ) {
    return {
      field: item.boostKind,
      multiplier: item.boostMultiplier,
      durationMs: item.boostDurationMs,
    }
  }

  /* Durations here mirror prisma/shopSeed.ts. They are only reached by a row
     whose boost* columns are unset — i.e. one seeded before those columns
     existed and never migrated. Keeping them in step matters anyway: if this
     path ever fires, it must not resurrect the old 24-hour boost. */
  const name = item.name.toLowerCase()
  if (name.includes('darmowy xp boost')) {
    return { field: 'xp', multiplier: 1.5, durationMs: 5 * 60 * 1000 }
  }
  if (name.includes('xp boost x2') || name.includes('xp boost ×2')) {
    return { field: 'xp', multiplier: 2.0, durationMs: 20 * 60 * 1000 }
  }
  if (name.includes('coins boost') || name.includes('coin boost')) {
    return { field: 'coins', multiplier: 1.5, durationMs: 20 * 60 * 1000 }
  }
  return null
}

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const { itemId } = parsed.data
    const userId = parseInt(session.user.id)

    const inv = await prisma.userInventory.findUnique({
      where: { userId_itemId: { userId, itemId } },
      include: { item: true },
    })

    if (!inv || inv.quantity <= 0) {
      return NextResponse.json({ error: 'Item not in inventory' }, { status: 404 })
    }
    if (inv.item.category !== 'boost' && inv.item.itemType !== 'consumable') {
      return NextResponse.json({ error: 'Not a boost item' }, { status: 400 })
    }

    const boost = resolveBoost(inv.item)
    if (!boost) {
      return NextResponse.json({ error: 'Unknown boost type' }, { status: 400 })
    }

    const now = new Date()

    /* What is already running for this currency.
       An expired boost is never cleared from the row, so a non-null timestamp
       is not enough — the expiry has to be in the future. */
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        xpBoostActiveUntil: true,
        xpBoostMultiplier: true,
        coinsBoostActiveUntil: true,
        coinsBoostMultiplier: true,
      },
    })
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const runningUntil =
      boost.field === 'xp' ? user.xpBoostActiveUntil : user.coinsBoostActiveUntil
    const runningMultiplier =
      boost.field === 'xp' ? user.xpBoostMultiplier : user.coinsBoostMultiplier
    const live = runningUntil !== null && runningUntil > now

    /* Activation used to overwrite the expiry AND the multiplier unconditionally,
       so clicking a free ×1.5/2h while a bought ×2/24h was running downgraded the
       rate, cut 22 hours off it, consumed the item and reported success.

       - weaker  → refuse, and keep the item
       - equal   → extend from the current expiry (you paid for the time)
       - stronger→ replace; a shorter, stronger boost is a real choice, but it
                   must not silently inherit the old window or a 2h item could
                   upgrade a 20h one. */
    let expiresAt: Date
    if (live && runningMultiplier > boost.multiplier) {
      return NextResponse.json(
        {
          error: 'BOOST_ACTIVE_STRONGER',
          message: `Masz już mocniejszy boost (×${runningMultiplier
            .toFixed(1)
            .replace('.', ',')}). Poczekaj, aż się skończy.`,
          activeMultiplier: runningMultiplier,
          activeUntil: runningUntil.toISOString(),
        },
        { status: 409 },
      )
    } else if (live && runningMultiplier === boost.multiplier) {
      expiresAt = new Date(runningUntil.getTime() + boost.durationMs)
    } else {
      expiresAt = new Date(now.getTime() + boost.durationMs)
    }

    const extended = live && runningMultiplier === boost.multiplier

    const userUpdate =
      boost.field === 'xp'
        ? { xpBoostActiveUntil: expiresAt, xpBoostMultiplier: boost.multiplier }
        : { coinsBoostActiveUntil: expiresAt, coinsBoostMultiplier: boost.multiplier }

    await prisma.$transaction([
      inv.quantity > 1
        ? prisma.userInventory.update({
            where: { userId_itemId: { userId, itemId } },
            data: { quantity: { decrement: 1 } },
          })
        : prisma.userInventory.delete({
            where: { userId_itemId: { userId, itemId } },
          }),
      prisma.user.update({ where: { id: userId }, data: userUpdate }),
    ])

    return NextResponse.json({
      field: boost.field,
      multiplier: boost.multiplier,
      expiresAt: expiresAt.toISOString(),
      /** True when this stacked onto an identical boost instead of replacing one. */
      extended,
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
