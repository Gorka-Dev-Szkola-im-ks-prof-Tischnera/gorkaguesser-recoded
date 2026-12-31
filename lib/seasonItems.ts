import { prisma } from '@/lib/prisma'
import { currentSeason, type SeasonInfo } from '@/lib/season'
import { seasonLabel } from '@/lib/seasonPass'
import type { SeasonTag } from '@/lib/apiTypes'

/**
 * Things that belong to a season (`ShopItem.seasonKey`).
 *
 * The owner's rule: when a season is over, its cosmetics leave the shop. They
 * are not in the rotation, not for sale, not giftable, in no bundle and in no
 * chest. Whoever has one keeps it and wears it, marked "Zdobyto · <season>";
 * for everybody else it says "Niedostępne". `ShopItem.keepAfterSeason` is the
 * admin's exception, and an item without a season is never touched.
 *
 * `isRetired` is that rule and nothing else: pure, decided by the seasons'
 * dates, never by a flag that somebody has to flip at midnight. A season that
 * has not started yet retires nothing, so its items sell as they always did.
 * Under SEASON_PREVIEW the previewed season decides, like everywhere else, but
 * only for what is shown: whatever is stored for everybody goes by
 * `SeasonIndex.running`.
 *
 * No 'server-only' import: the seeds and the socket server may load this.
 */

/** The ShopItem columns the rule reads. */
export interface SeasonedItem {
  seasonKey: string | null
  keepAfterSeason: boolean
}

/** For a Prisma `select`: what `isRetired` and `seasonTag` need. */
export const SEASON_ITEM_SELECT = { seasonKey: true, keepAfterSeason: true } as const

export interface IndexedSeason {
  key: string
  number: number
  name: string
  startsAt: Date
}

export interface SeasonIndex {
  /** The season that decides: the live one, or the one SEASON_PREVIEW shows. Null only in a database without seasons. */
  live: IndexedSeason | null
  /** The season that runs by the dates. Another one than `live` only under SEASON_PREVIEW. */
  running: IndexedSeason | null
  byKey: ReadonlyMap<string, IndexedSeason>
}

/** True when `a` came before `b`, by the same order lib/season.ts picks the live season with. */
function before(a: IndexedSeason, b: IndexedSeason): boolean {
  const gap = a.startsAt.getTime() - b.startsAt.getTime()
  return gap !== 0 ? gap < 0 : a.number < b.number
}

/** Is this item's season over, so that nobody can buy it any more? */
export function isRetired(item: SeasonedItem, index: SeasonIndex): boolean {
  if (!item.seasonKey || item.keepAfterSeason || !index.live) return false
  const season = index.byKey.get(item.seasonKey)
  return !!season && before(season, index.live)
}

/**
 * When this item leaves the shop for good: the day the next season starts, as
 * far as one is planned. Null for a thing that stays, for one whose season has
 * no successor yet, and for one that has already left.
 */
export function retiresAt(item: SeasonedItem, index: SeasonIndex, now: Date = new Date()): Date | null {
  if (!item.seasonKey || item.keepAfterSeason || isRetired(item, index)) return null
  const season = index.byKey.get(item.seasonKey)
  if (!season) return null
  let next: Date | null = null
  for (const other of index.byKey.values()) {
    if (before(season, other) && other.startsAt > now && (!next || other.startsAt < next)) next = other.startsAt
  }
  return next
}

/**
 * The season an item belongs to, as every answer carries it. Null for a thing
 * that was never on a track and for one the admin keeps: that one is sold like
 * any other, so neither "only this season" nor "Niedostępne" would be true.
 */
export function seasonTag(item: SeasonedItem, index: SeasonIndex): SeasonTag | null {
  if (!item.seasonKey || item.keepAfterSeason) return null
  const season = index.byKey.get(item.seasonKey)
  return { key: item.seasonKey, name: season?.name || item.seasonKey, gone: isRetired(item, index) }
}

/** An item ready for an answer: `season` in place of the two columns the rule reads. */
export function withSeasonTag<T extends SeasonedItem>(item: T, index: SeasonIndex): Omit<T, keyof SeasonedItem> & { season: SeasonTag | null } {
  const { seasonKey, keepAfterSeason, ...rest } = item
  return { ...rest, season: seasonTag({ seasonKey, keepAfterSeason }, index) }
}

/** Why a retired item cannot be had any more, for the answer of a route that refuses it. */
export function retiredMessage(item: SeasonedItem, index: SeasonIndex): string {
  return `${seasonLabel(seasonTag(item, index)?.name ?? '')} już się skończył i ta rzecz nie wróci do sklepu.`
}

/* One index per cached season: `currentSeason()` hands out the same object for
   a minute and a new one after `invalidateSeasonCache()`, so keying on it means
   this list is exactly as fresh as the season itself. On globalThis for the
   same reason as there: Next's route bundles and the socket server share it. */
const store = globalThis as unknown as { __ggSeasonIndex?: { of: SeasonInfo; index: SeasonIndex } | null }

/** What lib/season.ts picks when nothing is previewed: the last season that has started and is not archived, else the last one that has started. */
function byDates(seasons: (IndexedSeason & { endedAt: Date | null })[], now: Date): IndexedSeason | null {
  const started = seasons.filter((s) => s.startsAt <= now).sort((a, b) => (before(a, b) ? 1 : -1))
  return started.find((s) => !s.endedAt) ?? started[0] ?? null
}

/** All seasons with the one that decides. Cached together with `currentSeason()`. */
export async function loadSeasonIndex(): Promise<SeasonIndex> {
  const season = await currentSeason()
  const cached = store.__ggSeasonIndex
  if (cached && cached.of === season) return cached.index
  const rows = await prisma.season.findMany({ select: { key: true, number: true, name: true, startsAt: true, endedAt: true } })
  const byKey = new Map(rows.map((r) => [r.key, r]))
  const live = byKey.get(season.key) ?? null
  const index: SeasonIndex = { live, running: season.preview ? byDates(rows, new Date()) : live, byKey }
  store.__ggSeasonIndex = { of: season, index }
  return index
}
