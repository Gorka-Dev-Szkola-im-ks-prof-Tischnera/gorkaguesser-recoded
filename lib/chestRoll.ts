import { mulberry32, pickWeighted } from '@/lib/rng'

/**
 * Chest loot rolling.
 *
 * Pure and server-only. The client is handed the *result* plus a seed for the
 * debris scatter, and never the drop table: a chest ceremony the client could
 * roll is a chest ceremony the client can farm.
 *
 * Two-phase by design: `open` rolls and persists the loot, `collect` credits
 * it. That way a player who closes the tab mid-animation still gets what they
 * won, and replaying `collect` cannot pay twice.
 *
 * What is in a chest is the caller's business: `open` leaves out the items of a
 * season that is over (lib/seasonItems.ts) before it rolls, so their weight goes
 * to what is left.
 */

export type DropKind = 'coins' | 'gems' | 'xp' | 'item'

export interface DropEntry {
  id: number
  kind: string
  rarity: string
  weight: number
  minAmount: number
  maxAmount: number
  itemId: number | null
  label: string | null
  isGuaranteed: boolean
}

export interface Drop {
  kind: DropKind
  amount: number
  itemId: number | null
  label: string | null
  rarity: string
}

function amountFor(entry: DropEntry, rnd: () => number): number {
  const lo = Math.min(entry.minAmount, entry.maxAmount)
  const hi = Math.max(entry.minAmount, entry.maxAmount)
  if (hi <= lo) return lo
  return lo + Math.floor(rnd() * (hi - lo + 1))
}

/**
 * Roll one opening.
 *
 * Guaranteed entries always drop. The remaining slots are drawn by weight
 * *without replacement*, so a three-roll chest cannot hand you the same trinket
 * three times, except for currency, which is allowed to repeat because
 * "40 coins and another 30 coins" reads fine while two identical frames do not.
 *
 * @param seedHex  Hex string; also sent to the client so its debris scatter
 *                 matches what the server rolled.
 */
export function rollChest(
  entries: DropEntry[],
  rollCount: number,
  seedHex: string,
): Drop[] {
  const seed = parseInt(seedHex.slice(0, 8), 16) >>> 0
  const rnd = mulberry32(seed)

  const active = entries.filter((e) => e.weight > 0 || e.isGuaranteed)
  const guaranteed = active.filter((e) => e.isGuaranteed)
  let pool = active.filter((e) => !e.isGuaranteed)

  const drops: Drop[] = guaranteed.map((e) => ({
    kind: e.kind as DropKind,
    amount: amountFor(e, rnd),
    itemId: e.itemId,
    label: e.label,
    rarity: e.rarity,
  }))

  const slots = Math.max(0, rollCount - guaranteed.length)
  for (let i = 0; i < slots && pool.length > 0; i++) {
    const picked = pickWeighted(pool, (e) => e.weight, rnd)
    drops.push({
      kind: picked.kind as DropKind,
      amount: amountFor(picked, rnd),
      itemId: picked.itemId,
      label: picked.label,
      rarity: picked.rarity,
    })
    // Currency may repeat; a specific item may not.
    if (picked.kind === 'item') pool = pool.filter((e) => e.id !== picked.id)
  }

  return drops
}

/** Fold a roll into the totals a grant needs. */
export function summariseDrops(drops: Drop[]): { coins: number; gems: number; xp: number; itemIds: number[] } {
  let coins = 0, gems = 0, xp = 0
  const itemIds: number[] = []
  for (const d of drops) {
    if (d.kind === 'coins') coins += d.amount
    else if (d.kind === 'gems') gems += d.amount
    else if (d.kind === 'xp') xp += d.amount
    else if (d.kind === 'item' && d.itemId != null) itemIds.push(d.itemId)
  }
  return { coins, gems, xp, itemIds }
}

/**
 * Expected coin value of one opening.
 *
 * **This is the economy guard.** A chest bought with coins must be worth less
 * in coins than it costs, or the shop becomes a money printer and every balance
 * in the database is wrong within a day. Only a gem-priced chest may be
 * coin-positive. `prisma/chestSeed.ts` asserts this before it writes anything.
 */
export function expectedCoinValue(entries: DropEntry[], rollCount: number): number {
  const active = entries.filter((e) => e.weight > 0 || e.isGuaranteed)
  const guaranteed = active.filter((e) => e.isGuaranteed)
  const pool = active.filter((e) => !e.isGuaranteed)

  const mid = (e: DropEntry) => (Math.min(e.minAmount, e.maxAmount) + Math.max(e.minAmount, e.maxAmount)) / 2
  const coinsOf = (e: DropEntry) => (e.kind === 'coins' ? mid(e) : 0)

  let ev = guaranteed.reduce((sum, e) => sum + coinsOf(e), 0)

  const totalWeight = pool.reduce((sum, e) => sum + e.weight, 0)
  if (totalWeight > 0) {
    const perSlot = pool.reduce((sum, e) => sum + (e.weight / totalWeight) * coinsOf(e), 0)
    ev += perSlot * Math.max(0, rollCount - guaranteed.length)
  }
  return ev
}
