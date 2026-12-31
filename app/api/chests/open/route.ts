import { NextResponse } from 'next/server'
import { randomBytes } from 'crypto'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { utcDayKey } from '@/lib/dayUtils'
import { rollChest, type Drop } from '@/lib/chestRoll'
import { SEASON_ITEM_SELECT, isRetired, loadSeasonIndex } from '@/lib/seasonItems'
import { STREAK_SELECT, planStreakTouch } from '@/lib/streak'
import { dailyStreakBonusPct, isGemMilestone, DAILY_MILESTONE_GEMS } from '@/lib/dailyChest'

export const dynamic = 'force-dynamic'

/**
 * Roll a chest. Phase one of two: this decides the loot and stores it; nothing
 * is credited until `POST /api/chests/collect`.
 *
 * The client never sees the drop table, only the result and a seed for its
 * debris scatter. A chest the client could roll is a chest the client can farm.
 */
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = Number(session.user.id)

  let body: { source?: string; inventoryId?: number }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Nieprawidłowe żądanie' }, { status: 400 })
  }

  const source =
    body.source === 'shop' ? 'shop' : body.source === 'puzzle' ? 'puzzle' : 'daily'

  // One uncollected opening at a time. Without this a player could open the
  // daily chest, leave it uncollected, buy one, open that, and hold a growing
  // pile of un-banked rolls to cash in later, and the client would have no
  // idea which ceremony it was playing.
  const outstanding = await prisma.chestOpening.findFirst({ where: { userId, collectedAt: null } })
  if (outstanding) {
    return NextResponse.json({ error: 'Odbierz najpierw poprzednią skrzynkę' }, { status: 409 })
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isBanned: true, ...STREAK_SELECT },
  })
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (user.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })

  const today = utcDayKey()
  let tierKey: string | null = null
  let consumedInventoryId: number | null = null

  if (source === 'daily' || source === 'puzzle') {
    // The puzzle crate has to be earned. Re-checked here rather than trusted
    // from the client: the settle response says a crate is waiting, but the
    // client is not what decides that.
    if (source === 'puzzle') {
      const settled = await prisma.puzzleAttempt.findFirst({
        where: { userId, settledAt: { not: null }, puzzle: { date: today } },
        select: { id: true },
      })
      if (!settled) return NextResponse.json({ error: 'Najpierw skończ dzisiejsze puzzle' }, { status: 409 })
    }
    // Pinned to the lowest-rank tier: see lib/dailyChest.ts for why a free
    // chest whose tier climbs is serious inflation.
    const first = await prisma.chestTier.findFirst({ where: { isActive: true }, orderBy: { rank: 'asc' } })
    if (!first) return NextResponse.json({ error: 'Brak skrzynek' }, { status: 404 })
    tierKey = first.key
  } else {
    if (typeof body.inventoryId !== 'number') {
      return NextResponse.json({ error: 'Nie wskazano skrzynki' }, { status: 400 })
    }
    const row = await prisma.userInventory.findUnique({
      where: { id: body.inventoryId },
      select: { id: true, userId: true, quantity: true, item: { select: { chestTierKey: true } } },
    })
    if (!row || row.userId !== userId || row.quantity < 1 || !row.item.chestTierKey) {
      return NextResponse.json({ error: 'Nie masz takiej skrzynki' }, { status: 404 })
    }
    tierKey = row.item.chestTierKey
    consumedInventoryId = row.id
  }

  const [tier, seasons] = await Promise.all([
    prisma.chestTier.findUnique({
      where: { key: tierKey },
      include: { entries: { where: { isActive: true }, include: { item: { select: SEASON_ITEM_SELECT } } } },
    }),
    loadSeasonIndex(),
  ])
  // A thing whose season is over is in no chest any more.
  const entries = tier?.entries.filter((e) => !e.item || !isRetired(e.item, seasons)) ?? []
  if (!tier || entries.length === 0) {
    return NextResponse.json({ error: 'Skrzynka nie ma zawartości' }, { status: 409 })
  }

  const seed = randomBytes(8).toString('hex')
  let drops = rollChest(entries, tier.rollCount, seed)

  // ── The daily chest IS the daily reward ────────────────────────────────────
  // It replaced a flat coin payout, so it has to carry everything that payout
  // did or the change is a stealth nerf: the streak bonus on coins and XP, and
  // the gem milestone every fifth day.
  const now = new Date()
  const streakPlan = source === 'daily' ? planStreakTouch(user, now) : null
  const bonusPct = streakPlan ? dailyStreakBonusPct(streakPlan.streak) : 0

  if (streakPlan) {
    // Gems are left unscaled on purpose: they are the scarce currency, and the
    // milestone below is where a long streak pays out in gems.
    if (bonusPct > 0) {
      drops = drops.map((d) =>
        d.kind === 'coins' || d.kind === 'xp'
          ? { ...d, amount: Math.round(d.amount * (1 + bonusPct / 100)) }
          : d,
      )
    }
    if (isGemMilestone(streakPlan.streak)) {
      const milestone: Drop = {
        kind: 'gems',
        amount: DAILY_MILESTONE_GEMS,
        itemId: null,
        label: `Seria ${streakPlan.streak} dni`,
        rarity: 'epic',
      }
      drops = [...drops, milestone]
    }
  }

  try {
    const opening = await prisma.$transaction(async (tx) => {
      // Spend the shop chest in the same transaction that mints the opening, so
      // a crash cannot leave the player charged with nothing to collect.
      if (consumedInventoryId !== null) {
        const spent = await tx.userInventory.updateMany({
          where: { id: consumedInventoryId, userId, quantity: { gt: 0 } },
          data: { quantity: { decrement: 1 } },
        })
        if (spent.count === 0) throw new Error('CHEST_GONE')
      }
      if (streakPlan) {
        // `lastDailyClaimedAt` still drives the "daily available" dot in the
        // navbar, so opening the chest is what stamps it now.
        await tx.user.update({
          where: { id: userId },
          data: {
            lastDailyClaimedAt: now,
            dailyStreak: streakPlan.streak,
            streakLastDay: today,
            streakBest: Math.max(user.streakBest, streakPlan.streak),
          },
        })
        await tx.streakDay.createMany({
          data: [{ userId, day: today, source: 'daily_reward' }],
          skipDuplicates: true,
        })
      }
      return tx.chestOpening.create({
        data: {
          userId,
          tierId: tier.id,
          source,
          // Only the daily chest is capped; the unique index treats NULL as
          // distinct, so shop openings stay unlimited.
          // Set for every once-a-day source. This is what the unique index on
          // (userId, source, dayKey) uses to cap them: leaving it null for the
          // puzzle crate would make it farmable, since Postgres treats NULLs as
          // distinct.
          dayKey: source === 'daily' || source === 'puzzle' ? today : null,
          loot: JSON.stringify(drops),
          seed,
        },
      })
    })

    return NextResponse.json({
      openingId: opening.id,
      tierKey: tier.key,
      tierName: tier.name,
      hitsToOpen: tier.hitsToOpen,
      seed,
      drops,
      streak: streakPlan?.streak ?? null,
      bonusPct,
    })
  } catch (err) {
    if (err instanceof Error && err.message === 'CHEST_GONE') {
      return NextResponse.json({ error: 'Nie masz takiej skrzynki' }, { status: 409 })
    }
    // The unique index on (userId, source, dayKey) is what actually enforces
    // one daily chest per day, under any amount of concurrency.
    if (err instanceof Error && (err as { code?: string }).code === 'P2002') {
      return NextResponse.json({ error: 'Dzisiejsza skrzynka już otwarta' }, { status: 409 })
    }
    console.error('[chest open]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
