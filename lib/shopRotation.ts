/**
 * The daily shop rotation.
 *
 * Two shelves:
 *   - "Stała oferta" (ShopItem.isPermanent): boosts, chests, unlocks and a few
 *     basics. Always on sale, never rotates.
 *   - The rotating shelf: everything else that is active, in fixed slots per
 *     category (ROTATION_SLOTS). A picked item stays a few days
 *     (SHELF_DWELL_DAYS): each UTC day only `dailySwaps(slots)` items of a
 *     category leave, the ones that have been on the shelf longest, and the
 *     freed slots go to the items that came on longest ago
 *     (ShopItem.lastRotatedAt, the day an item last came onto the shelf;
 *     never-shown first), so every item comes back in turn and none is starved
 *     by bad luck. Ties are broken by a stable hash of the id, so equal items
 *     do not line up by id. Because only part of a category changes each day,
 *     "Ostatni dzień" on a card marks the few that really leave at midnight.
 * Daily-free items and live limited editions sit outside both shelves and are
 * always available (lib/shopPricing.ts isItemAvailable).
 *
 * Things of a season that is over (lib/seasonItems.ts) are in no pool at all.
 * A season starts at midnight in Warsaw, which is not midnight in UTC, and the
 * site can be updated after it started: then the day's row already exists and
 * still holds some of them. They are taken out of it and only their slots are
 * filled, from the same queue as every day (replaceRetired); everything else
 * stays where it is and keeps its price. The row follows the season that really
 * runs: what SEASON_PREVIEW shows is worked out on top of it and never stored.
 *
 * The first request of the day (any route that needs the shelf) reads the
 * latest earlier DailyShopState row (the shelf the dwell continues from),
 * writes that day's row and stamps lastRotatedAt on the items that came onto
 * the shelf that day (not on the ones staying), in one transaction. `date` is
 * unique, so concurrent first requests race on the insert: one wins, the rest
 * roll back (their stamps included) and read the winner's row. The picks
 * themselves are deterministic for a given database state, so a loser would have
 * picked the same shelf anyway.
 *
 * Sales are deterministic too: a PRNG seeded from the day key picks 10 to 25
 * percent of the shelf (Stała oferta included); dailySalePercent in
 * lib/shopPricing.ts gives each its percentage.
 *
 * "Wraca za ~N dni": the same daily step, simulated forward from today's
 * shelf and stamps, says when an off-shelf item is next picked (`returnsAt`)
 * and when a shelf item leaves (`leavesAt`). It assumes the catalogue does not
 * change, so the UI shows it as an estimate, but it knows when the next season
 * starts: nothing is promised to come back after it is gone for good. The
 * result is cached per process for the day (and refreshed when the day's row
 * changes, for example after the admin shop reset, or when the season does).
 */

import { prisma } from '@/lib/prisma'
import { utcDayKey, utcDayStart, nextUtcMidnight } from '@/lib/dayUtils'
import { mulberry32, dayHash } from '@/lib/rng'
import { isSellableCategory } from '@/lib/chatStickers'
import { SEASON_ITEM_SELECT, isRetired, loadSeasonIndex, retiresAt, type SeasonIndex, type SeasonedItem } from '@/lib/seasonItems'

/** Shelf slots per category on the rotating shelf. */
export const ROTATION_SLOTS: Readonly<Record<string, number>> = {
  avatar_frame: 6,
  title: 6,
  profile_theme: 4,
  font: 3,
  name_style: 3,
  sticker: 3,
  guess_pin: 2,
}
/** Slots for a category not listed above. */
export const DEFAULT_ROTATION_SLOTS = 2

export function rotationSlots(category: string): number {
  return ROTATION_SLOTS[category] ?? DEFAULT_ROTATION_SLOTS
}

/** About how many days a picked item stays on the rotating shelf. */
export const SHELF_DWELL_DAYS = 3

/**
 * How many of a category's slots change hands each day, so a pick stays about
 * SHELF_DWELL_DAYS (6 slots: 2 a day, 3 slots: 1 a day).
 */
export function dailySwaps(slots: number): number {
  return slots <= 0 ? 0 : Math.max(1, Math.ceil(slots / SHELF_DWELL_DAYS))
}

const DAY_MS = 86_400_000
/** How far ahead the return estimate looks. Past it, an item reads as "later". */
const HORIZON_DAYS = 120
const CACHE_MS = 10 * 60_000

/** The ShopItem columns the rotation reads. */
export interface RotationCandidate {
  id: number
  category: string
  isPermanent: boolean
  isDailyFree: boolean
  isLimitedEdition: boolean
  lastRotatedAt: Date | null
  /** When it leaves the shop with its season; null when it stays. */
  retiresAt: Date | null
}

const CANDIDATE_SELECT = {
  id: true, category: true, isPermanent: true, isDailyFree: true, isLimitedEdition: true, lastRotatedAt: true,
  ...SEASON_ITEM_SELECT,
} as const

type ShelfFlags = Pick<RotationCandidate, 'category' | 'isPermanent' | 'isDailyFree' | 'isLimitedEdition'>

/**
 * In the rotating pool: not in the Stała oferta, not daily-free, not a limited
 * edition, and a category the shop sells today (chat stickers wait for
 * CHAT_STICKERS_LIVE in lib/chatStickers.ts).
 */
export function isRotating(item: ShelfFlags): boolean {
  return !item.isPermanent && !item.isDailyFree && !item.isLimitedEdition && isSellableCategory(item.category)
}

/** In the Stała oferta (and therefore in every day's snapshot). */
export function isStandingOffer(item: ShelfFlags): boolean {
  return item.isPermanent && !item.isDailyFree && !item.isLimitedEdition && isSellableCategory(item.category)
}

/** FNV-1a over the id: a fixed, well-spread tie-breaker. */
function idHash(id: number): number {
  let h = 0x811c9dc5
  const s = `gg-shop-${id}`
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

type Queued = { id: number; stamp: number; hash: number; until: number }

function byQueue(a: Queued, b: Queued): number {
  return a.stamp - b.stamp || a.hash - b.hash || a.id - b.id
}

function groupByCategory<T extends { category: string }>(items: T[]): Map<string, T[]> {
  const out = new Map<string, T[]>()
  for (const item of items) {
    const list = out.get(item.category)
    if (list) list.push(item)
    else out.set(item.category, [item])
  }
  return out
}

/**
 * One day of one category. `on` is the shelf it continues from, `off` the rest
 * of the category's pool; `stamp` is the day an item last came onto the shelf.
 * At most `swaps` items leave (more when the slot count shrank), the ones on
 * the shelf longest; the freed slots go to the off-shelf items that came on
 * longest ago. Fewer leave when there are not enough items to replace them.
 */
function stepCategory(on: Queued[], off: Queued[], slots: number, swaps: number): { stay: Queued[]; enter: Queued[] } {
  const longestOn = [...on].sort(byQueue)
  const longestOff = [...off].sort(byQueue)
  const stayCount = Math.min(longestOn.length, Math.max(slots - swaps, slots - longestOff.length, 0))
  return {
    stay: longestOn.slice(longestOn.length - stayCount),
    enter: longestOff.slice(0, Math.max(0, slots - stayCount)),
  }
}

function queued(item: RotationCandidate): Queued {
  return {
    id: item.id,
    stamp: item.lastRotatedAt?.getTime() ?? Number.NEGATIVE_INFINITY,
    hash: idHash(item.id),
    until: item.retiresAt?.getTime() ?? Number.POSITIVE_INFINITY,
  }
}

/**
 * Today's rotating shelf, continuing from `previous` (the shelf of the latest
 * earlier rotation, `elapsedDays` ago; null on a fresh database): per category
 * `dailySwaps(slots)` items a day leave and the freed slots are refilled
 * oldest-first. With `elapsedDays` 0 nobody has to leave and only empty slots
 * are filled. Returns the whole shelf and the items that came onto it today
 * (the only ones whose lastRotatedAt is stamped).
 */
export function pickShelf(
  pool: RotationCandidate[],
  previous: ReadonlySet<number> | null = null,
  elapsedDays = 1,
): { shelf: number[]; entered: number[] } {
  const shelf: number[] = []
  const entered: number[] = []
  for (const [category, items] of groupByCategory(pool.filter(isRotating))) {
    const slots = rotationSlots(category)
    const swaps = Math.min(slots, dailySwaps(slots) * elapsedDays)
    const on = items.filter((i) => previous?.has(i.id)).map(queued)
    const off = items.filter((i) => !previous?.has(i.id)).map(queued)
    const { stay, enter } = stepCategory(on, off, slots, swaps)
    shelf.push(...stay.map((q) => q.id), ...enter.map((q) => q.id))
    entered.push(...enter.map((q) => q.id))
  }
  return { shelf, entered }
}

/** Seeded Fisher-Yates. */
function seededShuffle<T>(arr: readonly T[], rnd: () => number): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** The day's sale picks: 10 to 25 percent of the shelf, from a day-seeded PRNG. */
export function pickSales(date: string, shelfIds: readonly number[]): number[] {
  const ids = [...shelfIds].sort((a, b) => a - b)
  const rnd = mulberry32(dayHash(date, 0x5a1e))
  const ratio = 0.1 + rnd() * 0.15
  const count = Math.max(0, Math.round(ids.length * ratio))
  return seededShuffle(ids, rnd).slice(0, count)
}

export interface DailyRotation {
  /** UTC day key, "YYYY-MM-DD". */
  date: string
  /** When this rotation ends (next UTC midnight). */
  resetAt: Date
  /** Everything on sale today: the rotating shelf plus the Stała oferta. */
  rotationIds: number[]
  /** Discounted today; a subset of rotationIds. */
  saleItemIds: number[]
  /** Slots per category of the rotating pool. */
  slots: Record<string, number>
  /** Rotating items on today's shelf: when they leave (null: they stay past the horizon). */
  leavesAt: Map<number, Date | null>
  /** Rotating items off the shelf: the UTC day start they are next picked (null: past the horizon, or not before their season ends). */
  returnsAt: Map<number, Date | null>
  /** The seasons this shelf was made for, for `isRetired`. */
  seasons: SeasonIndex
}

type DayState = { id: number; rotatedInIds: string; saleItemIds: string }

let cache: { date: string; state: DayState; at: number; value: DailyRotation } | null = null

/** Is what this process worked out still what the database says today, in the same season? */
function cachedRotation(date: string, state: DayState, seasons: SeasonIndex): DailyRotation | null {
  if (!cache || cache.date !== date || Date.now() - cache.at >= CACHE_MS) return null
  const same =
    cache.state.id === state.id &&
    cache.state.rotatedInIds === state.rotatedInIds &&
    cache.state.saleItemIds === state.saleItemIds &&
    cache.value.seasons.live?.key === seasons.live?.key
  return same ? { ...cache.value, seasons } : null
}

/** Drop the cached rotation: after a change to an item that this day's row does not show. */
export function invalidateRotationCache(): void {
  cache = null
}

function parseIds(raw: string | null | undefined): number[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((n): n is number => typeof n === 'number') : []
  } catch {
    return []
  }
}

/**
 * Create today's row and stamp the items that came onto the shelf, or read the
 * row a racing request wrote. Returns the row and the ids stamped today (the
 * same for the winner and a loser: the picks are deterministic).
 */
async function ensureDayState(date: string, dayStart: Date, pool: RotationCandidate[]) {
  // The shelf the dwell continues from: the latest earlier rotation.
  const prior = await prisma.dailyShopState.findFirst({
    where: { date: { lt: date } },
    orderBy: { date: 'desc' },
    select: { date: true, rotatedInIds: true },
  })
  const priorStart = prior ? Date.parse(`${prior.date}T00:00:00.000Z`) : NaN
  const elapsedDays = Number.isFinite(priorStart) ? Math.max(1, Math.round((dayStart.getTime() - priorStart) / DAY_MS)) : 1
  const { shelf, entered } = pickShelf(pool, prior ? new Set(parseIds(prior.rotatedInIds)) : null, elapsedDays)
  const standing = pool.filter(isStandingOffer).map((i) => i.id)
  const rotationIds = [...standing, ...shelf]
  const saleItemIds = pickSales(date, rotationIds)
  try {
    return await prisma.$transaction(async (tx) => {
      const state = await tx.dailyShopState.create({
        data: { date, rotatedInIds: JSON.stringify(rotationIds), saleItemIds: JSON.stringify(saleItemIds) },
      })
      if (entered.length > 0) {
        await tx.shopItem.updateMany({ where: { id: { in: entered } }, data: { lastRotatedAt: dayStart } })
      }
      if (saleItemIds.length > 0) {
        await tx.shopItem.updateMany({ where: { id: { in: saleItemIds } }, data: { lastSaleAt: dayStart } })
      }
      return { state, entered }
    })
  } catch (err) {
    if ((err as { code?: string } | null)?.code === 'P2002') {
      const winner = await prisma.dailyShopState.findUnique({ where: { date } })
      if (winner) return { state: winner, entered }
    }
    throw err
  }
}

/** Everything that takes turns while `seasons.live` runs, and what has left the shop before it. */
function splitPool(items: (Omit<RotationCandidate, 'retiresAt'> & SeasonedItem)[], seasons: SeasonIndex, now: Date) {
  const retired = new Set(items.filter((i) => isRetired(i, seasons)).map((i) => i.id))
  const pool: RotationCandidate[] = items
    .filter((i) => !retired.has(i.id))
    .map((i) => ({ ...i, retiresAt: retiresAt(i, seasons, now) }))
  return { pool, retired }
}

function readDay(state: DayState) {
  return { rotationIds: parseIds(state.rotatedInIds), saleItemIds: parseIds(state.saleItemIds) }
}

/** A day that has already begun without what has retired since: those slots are filled, everything else stays. */
function withoutRetired(state: DayState, pool: RotationCandidate[], retired: ReadonlySet<number>) {
  const { rotationIds, saleItemIds } = readDay(state)
  const { entered } = pickShelf(pool, new Set(rotationIds), 0)
  return {
    rotationIds: [...rotationIds.filter((id) => !retired.has(id)), ...entered],
    saleItemIds: saleItemIds.filter((id) => !retired.has(id)),
    entered,
  }
}

/**
 * The same, stored. Requests race here too: the write goes through only while
 * the row is the one that was read, and whoever comes second reads what the
 * first wrote.
 */
async function replaceRetired(state: DayState, dayStart: Date, pool: RotationCandidate[], retired: ReadonlySet<number>) {
  const { entered, ...day } = withoutRetired(state, pool, retired)
  const rotatedInIds = JSON.stringify(day.rotationIds)
  const saleItemIds = JSON.stringify(day.saleItemIds)
  const won = await prisma.$transaction(async (tx) => {
    const { count } = await tx.dailyShopState.updateMany({
      where: { id: state.id, rotatedInIds: state.rotatedInIds },
      data: { rotatedInIds, saleItemIds },
    })
    if (count > 0 && entered.length > 0) {
      await tx.shopItem.updateMany({ where: { id: { in: entered } }, data: { lastRotatedAt: dayStart } })
    }
    return count > 0
  })
  const now = won ? { ...state, rotatedInIds, saleItemIds } : await prisma.dailyShopState.findUnique({ where: { id: state.id } })
  return { state: now ?? state, entered }
}

/**
 * Run the same daily step forward from today's shelf. Returns, per rotating
 * item, the first future day (1 = tomorrow) it is on the shelf and the first
 * future day it is off it. `enteredToday` are the items that came onto the
 * shelf today: their stamp is today even if this process read the pool before
 * the stamp was written.
 */
function simulate(pool: RotationCandidate[], shelfToday: Set<number>, enteredToday: Set<number>, dayStartMs: number) {
  const firstOn = new Map<number, number | null>()
  const firstOff = new Map<number, number | null>()
  for (const [category, items] of groupByCategory(pool.filter(isRotating))) {
    const slots = rotationSlots(category)
    const swaps = dailySwaps(slots)
    for (const i of items) {
      firstOn.set(i.id, null)
      firstOff.set(i.id, null)
    }
    if (items.length <= slots) continue // the whole category is always on the shelf
    let on: Queued[] = []
    let off: Queued[] = []
    for (const i of items) {
      const q = queued(i)
      if (shelfToday.has(i.id)) {
        if (enteredToday.has(i.id) || !Number.isFinite(q.stamp)) q.stamp = Math.max(q.stamp, dayStartMs)
        on.push(q)
      } else {
        off.push(q)
      }
    }
    let pending = items.length
    for (let day = 1; day <= HORIZON_DAYS && pending > 0; day++) {
      const dayMs = dayStartMs + day * DAY_MS
      // What the next season retires until then is gone before the step.
      const retiring = [...on, ...off].filter((q) => q.until <= dayMs)
      if (retiring.length > 0) {
        pending -= retiring.filter((q) => firstOn.get(q.id) === null && firstOff.get(q.id) === null).length
        on = on.filter((q) => q.until > dayMs)
        off = off.filter((q) => q.until > dayMs)
      }
      const { stay, enter } = stepCategory(on, off, slots, swaps)
      const stayIds = new Set(stay.map((q) => q.id))
      const enterIds = new Set(enter.map((q) => q.id))
      for (const q of on) {
        if (!stayIds.has(q.id) && firstOff.get(q.id) === null && shelfToday.has(q.id)) { firstOff.set(q.id, day); pending-- }
      }
      for (const q of enter) {
        if (firstOn.get(q.id) === null && !shelfToday.has(q.id)) { firstOn.set(q.id, day); pending-- }
        q.stamp = dayMs
      }
      const leaving = on.filter((q) => !stayIds.has(q.id))
      on = [...stay, ...enter]
      off = [...off.filter((q) => !enterIds.has(q.id)), ...leaving]
    }
  }
  return { firstOn, firstOff }
}

/**
 * Today's rotation: the row every route prices from, plus the return
 * estimates. Creates the row on the first call of the day.
 */
export async function getDailyRotation(now: Date = new Date()): Promise<DailyRotation> {
  const date = utcDayKey(now)
  const [existing, seasons] = await Promise.all([
    prisma.dailyShopState.findUnique({ where: { date } }),
    loadSeasonIndex(),
  ])
  const known = existing && cachedRotation(date, existing, seasons)
  if (known) return known

  const dayStart = utcDayStart(now)
  const items = await prisma.shopItem.findMany({ where: { isActive: true }, select: CANDIDATE_SELECT, orderBy: { id: 'asc' } })
  const holds = (day: DayState, retired: ReadonlySet<number>) => parseIds(day.rotatedInIds).some((id) => retired.has(id))

  // The row is everybody's shelf, so it goes by the season that really runs.
  const running = splitPool(items, { ...seasons, live: seasons.running }, now)
  // An existing row was committed before this pool read, so its stamps are in it.
  let today: { state: DayState; entered: number[] } = existing
    ? { state: existing, entered: [] }
    : await ensureDayState(date, dayStart, running.pool)
  if (holds(today.state, running.retired)) today = await replaceRetired(today.state, dayStart, running.pool, running.retired)
  const { state } = today

  // What this server shows goes by the season that decides, and that part is never stored.
  const { pool, retired } = splitPool(items, seasons, now)
  const shown = holds(state, retired) ? withoutRetired(state, pool, retired) : { ...readDay(state), entered: [] }
  const { rotationIds, saleItemIds } = shown
  const shelfToday = new Set(rotationIds)
  const rotating = pool.filter(isRotating)

  const { firstOn, firstOff } = simulate(pool, shelfToday, new Set([...today.entered, ...shown.entered]), dayStart.getTime())
  const leavesAt = new Map<number, Date | null>()
  const returnsAt = new Map<number, Date | null>()
  for (const item of rotating) {
    if (shelfToday.has(item.id)) {
      const off = firstOff.get(item.id) ?? null
      const turn = off === null ? null : new Date(dayStart.getTime() + off * DAY_MS)
      leavesAt.set(item.id, turn && item.retiresAt && item.retiresAt < turn ? item.retiresAt : turn ?? item.retiresAt)
    } else {
      const on = firstOn.get(item.id) ?? null
      returnsAt.set(item.id, on === null ? null : new Date(dayStart.getTime() + on * DAY_MS))
    }
  }

  const slots: Record<string, number> = {}
  for (const category of groupByCategory(rotating).keys()) slots[category] = rotationSlots(category)

  const value: DailyRotation = {
    date,
    resetAt: nextUtcMidnight(now),
    rotationIds,
    saleItemIds,
    slots,
    leavesAt,
    returnsAt,
    seasons,
  }
  cache = { date, state, at: Date.now(), value }
  return value
}

/** Whole days from `now` until `at`, rounded up; for "Wraca za ~N dni". */
export function daysUntil(at: Date, now: Date = new Date()): number {
  return Math.max(1, Math.ceil((at.getTime() - now.getTime()) / DAY_MS))
}
