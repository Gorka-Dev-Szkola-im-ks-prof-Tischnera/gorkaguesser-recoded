import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { utcDayKey, nextUtcMidnight } from '@/lib/dayUtils'
import type { Drop } from '@/lib/chestRoll'
import { STREAK_SELECT, displayStreak } from '@/lib/streak'
import { dailyStreakBonusPct, isGemMilestone, DAILY_GEM_MILESTONE, DAILY_MILESTONE_GEMS } from '@/lib/dailyChest'

export const dynamic = 'force-dynamic'

/**
 * What chests this player can open right now, plus anything already rolled but
 * not yet collected.
 *
 * That last part matters: `open` rolls the loot and persists it, and `collect`
 * credits it. If someone closes the tab mid-ceremony the reward is not lost and
 * — just as importantly — cannot be re-rolled, because the opening already
 * exists and the unique index will not let a second one be created.
 */
export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = Number(session.user.id)
  const today = utcDayKey()

  const [tiers, dailyToday, puzzleToday, puzzleSettled, pending, inventory, user] = await Promise.all([
    prisma.chestTier.findMany({ where: { isActive: true }, orderBy: { rank: 'asc' } }),
    prisma.chestOpening.findFirst({ where: { userId, source: 'daily', dayKey: today } }),
    prisma.chestOpening.findFirst({ where: { userId, source: 'puzzle', dayKey: today } }),
    // The crate the daily jigsaw pays out. Earned by finishing a run, not by
    // solving it — a bad guess after a real attempt still bought the crate.
    prisma.puzzleAttempt.findFirst({
      where: { userId, settledAt: { not: null }, puzzle: { date: today } },
      select: { id: true },
    }),
    prisma.chestOpening.findFirst({
      where: { userId, collectedAt: null },
      orderBy: { rolledAt: 'asc' },
      include: { tier: true },
    }),
    // Shop-bought chests waiting in the backpack.
    prisma.userInventory.findMany({
      where: { userId, quantity: { gt: 0 }, item: { chestTierKey: { not: null } } },
      select: { id: true, quantity: true, item: { select: { id: true, name: true, chestTierKey: true } } },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: STREAK_SELECT }),
  ])

  // The daily chest carries the streak that the old coin reward used to own, so
  // the card can show what tomorrow is worth before you open anything.
  const streak = user ? displayStreak(user) : 0
  const available = dailyToday === null && tiers.length > 0
  const wouldBeStreak = available ? streak + 1 : streak

  return NextResponse.json({
    tiers: tiers.map((t) => ({
      key: t.key, name: t.name, rank: t.rank, hitsToOpen: t.hitsToOpen,
    })),
    daily: {
      // Pinned to the lowest-rank tier — see lib/dailyChest.ts for why the tier
      // does not climb with the streak.
      tierKey: tiers[0]?.key ?? null,
      available,
      nextAvailableAt: dailyToday ? nextUtcMidnight().toISOString() : null,
      streak,
      /** The streak this opening would put you on. */
      wouldBeStreak,
      bonusPct: dailyStreakBonusPct(wouldBeStreak),
      /** Gems waiting at the milestone, or 0 if this is not one. */
      milestoneGems: isGemMilestone(wouldBeStreak) ? DAILY_MILESTONE_GEMS : 0,
      /** Days until the next gem milestone. */
      daysToMilestone: (DAILY_GEM_MILESTONE - (wouldBeStreak % DAILY_GEM_MILESTONE)) % DAILY_GEM_MILESTONE,
    },
    /**
     * The crate a finished puzzle earns.
     *
     * Offered rather than granted at settle time: `/api/chests/open` allows one
     * uncollected opening at a time, so minting a ChestOpening inside the
     * puzzle's settle transaction would collide with a daily chest sitting
     * unclaimed and there would be no ceremony to show it in. This way the
     * puzzle page gets a button and the whole existing roll/collect path is
     * reused unchanged.
     *
     * Pinned to the lowest tier, same as the daily — see lib/dailyChest.ts for
     * why a free chest that climbs is serious inflation.
     */
    puzzle: {
      tierKey: tiers[0]?.key ?? null,
      earned: puzzleSettled !== null,
      available: puzzleSettled !== null && puzzleToday === null && tiers.length > 0,
      nextAvailableAt: puzzleToday ? nextUtcMidnight().toISOString() : null,
    },
    owned: inventory.map((row) => ({
      inventoryId: row.id,
      itemId: row.item.id,
      name: row.item.name,
      tierKey: row.item.chestTierKey,
      quantity: row.quantity,
    })),
    pending: pending
      ? {
          openingId: pending.id,
          tierKey: pending.tier.key,
          hitsToOpen: pending.tier.hitsToOpen,
          seed: pending.seed,
          drops: JSON.parse(pending.loot) as Drop[],
        }
      : null,
  })
}
