import { prisma } from '@/lib/prisma'
import { seasonLabel } from '@/lib/seasonPass'
import { rollIfDue } from '@/lib/seasonRoll'

/**
 * Which season is running, from the database.
 *
 * Seasons are Season rows (seeded by prisma/seedSummerRewards.ts and
 * prisma/seedSeasonPlanLekcji.ts). The live one is the row with the latest
 * `startsAt` that has already started and is not archived (`endedAt`). Nothing
 * has to flip at midnight: on 2027-01-01 (00:00 Warsaw time) "Plan lekcji"
 * simply becomes the latest started season.
 *
 * A new season starts everybody again: level 1, no XP, the pass from the
 * beginning. The first `currentSeason()` that sees it live does that once and
 * archives the season before (lib/seasonRoll.ts). Items, coins, gems, claims
 * and the all-time statistics stay.
 *
 * SEASON_PREVIEW=<key> forces a season on a test server (for example
 * SEASON_PREVIEW=plan-lekcji before it starts). It changes what every page and
 * the pass show (name, dates, the track of that key). It never writes: nobody
 * is reset, nothing re-stamps `User.seasonKey`, points earned meanwhile are
 * only added on top, and turning the preview off leaves the live progress where
 * it was.
 *
 * Pass points. `User.seasonXp` holds the points of the season named by
 * `User.seasonKey` (null means the live season: new accounts start there).
 * Between the start of a season and its roll a pile can be stale, so every read
 * treats a stale key as 0 (`effectiveSeasonXp`) and every payout drops a stale
 * pile before it adds to it (lib/grants.ts).
 *
 * No 'server-only' import: server.ts and the socket server (tsx, plain Node)
 * load this too.
 */

export interface SeasonInfo {
  id: number
  number: number
  key: string
  /** Bare name ("Plan lekcji"). */
  name: string
  /** "Sezon „Plan lekcji”" / "Sezon 2026/2027". */
  label: string
  startsAt: Date
  endsAt: Date | null
  /** Set when the season was closed and its board archived. */
  endedAt: Date | null
  /** True when SEASON_PREVIEW picked it. */
  preview: boolean
  /**
   * It has started, but the levels and the pass points have not been put back yet: the first minutes of a deploy, or a roll
   * that failed. Accounts without a `seasonKey` then still hold points of the season before (lib/seasonRoll.ts).
   */
  unrolled: boolean
}

/** Same JSON shape for API responses (dates as ISO strings). */
export interface SeasonJson {
  key: string
  number: number
  name: string
  label: string
  startsAt: string
  endsAt: string | null
  preview: boolean
}

type SeasonRow = {
  id: number
  number: number
  key: string
  name: string
  startsAt: Date
  endsAt: Date | null
  endedAt: Date | null
  levelResetAt: Date | null
  rolledAt: Date | null
}

const SEASON_SELECT = {
  id: true, number: true, key: true, name: true, startsAt: true, endsAt: true, endedAt: true, levelResetAt: true, rolledAt: true,
} as const

const CACHE_MS = 60_000
// On globalThis so the Next route bundles and the socket server (one Node
// process, separate module instances) share one season, and the admin reset's
// invalidateSeasonCache() also reaches the socket side (as in lib/cosmetics.ts).
const store = globalThis as unknown as {
  __ggSeasonCache?: { value: SeasonInfo; at: number } | null
  __ggSeasonLoad?: Promise<SeasonInfo> | null
  __ggSeasonPreviewWarned?: boolean
}

function toInfo(row: SeasonRow, preview: boolean, unrolled = false): SeasonInfo {
  return {
    id: row.id,
    number: row.number,
    key: row.key,
    name: row.name,
    label: seasonLabel(row.name || String(row.number)),
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    endedAt: row.endedAt,
    preview,
    unrolled,
  }
}

export function seasonToJson(season: SeasonInfo): SeasonJson {
  return {
    key: season.key,
    number: season.number,
    name: season.name,
    label: season.label,
    startsAt: season.startsAt.toISOString(),
    endsAt: season.endsAt?.toISOString() ?? null,
    preview: season.preview,
  }
}

/** The season the date says is live, ignoring SEASON_PREVIEW. */
async function liveSeasonRow(now: Date): Promise<SeasonRow | null> {
  const open = await prisma.season.findFirst({
    where: { startsAt: { lte: now }, endedAt: null },
    orderBy: [{ startsAt: 'desc' }, { number: 'desc' }],
    select: SEASON_SELECT,
  })
  if (open) return open
  // Everything that started is archived: the last archived one still names
  // the time until a new season is seeded.
  const started = await prisma.season.findFirst({
    where: { startsAt: { lte: now } },
    orderBy: [{ startsAt: 'desc' }, { number: 'desc' }],
    select: SEASON_SELECT,
  })
  if (started) return started
  return prisma.season.findFirst({ orderBy: [{ startsAt: 'asc' }, { number: 'asc' }], select: SEASON_SELECT })
}

async function loadCurrentSeason(now: Date): Promise<SeasonInfo> {
  const previewKey = process.env.SEASON_PREVIEW?.trim()
  if (previewKey) {
    const row = await prisma.season.findUnique({ where: { key: previewKey }, select: SEASON_SELECT })
    if (row) return toInfo(row, true)
    if (!store.__ggSeasonPreviewWarned) {
      store.__ggSeasonPreviewWarned = true
      console.warn(`[season] SEASON_PREVIEW=${previewKey} matches no Season.key; using the live season`)
    }
  }
  const row = await liveSeasonRow(now)
  if (!row) {
    // Only an empty Season table gets here; the season migration always
    // leaves a row, so this is a database nobody migrated.
    return {
      id: 0, number: 1, key: 'sezon', name: '', label: 'Sezon',
      startsAt: new Date(0), endsAt: null, endedAt: null, preview: false, unrolled: false,
    }
  }
  const rolled = await rollIfDue(row, now)
  // `rolledAt` alone: an older version has already stamped every account for this season.
  return toInfo(row, false, !rolled && !row.rolledAt)
}

/**
 * The live season, cached for a minute per process. One refresh at a time: when
 * it is the one that starts a new season, everybody else waits for it instead
 * of queueing on the database.
 */
export async function currentSeason(): Promise<SeasonInfo> {
  const cached = store.__ggSeasonCache
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value
  if (store.__ggSeasonLoad) return store.__ggSeasonLoad

  const load = loadCurrentSeason(new Date())
  store.__ggSeasonLoad = load
  try {
    const value = await load
    // Not when invalidateSeasonCache() came in between: this one is already old.
    if (store.__ggSeasonLoad === load) store.__ggSeasonCache = { value, at: Date.now() }
    return value
  } finally {
    if (store.__ggSeasonLoad === load) store.__ggSeasonLoad = null
  }
}

/** currentSeason() that never throws: null when the database is unreachable. */
export async function currentSeasonSafe(): Promise<SeasonInfo | null> {
  try {
    return await currentSeason()
  } catch (err) {
    console.error('[season]', err instanceof Error ? err.message : err)
    return null
  }
}

/** Drop the cached season (after the admin reset or a seed in this process). */
export function invalidateSeasonCache(): void {
  store.__ggSeasonCache = null
  store.__ggSeasonLoad = null
}

/** The next season after `season`, if one is already seeded. */
export async function nextSeasonAfter(season: Pick<SeasonInfo, 'startsAt' | 'id'>): Promise<SeasonInfo | null> {
  const row = await prisma.season.findFirst({
    where: { startsAt: { gt: season.startsAt }, endedAt: null, id: { not: season.id } },
    orderBy: [{ startsAt: 'asc' }, { number: 'asc' }],
    select: SEASON_SELECT,
  })
  return row ? toInfo(row, false) : null
}

/* ── Pass points ───────────────────────────────────────────────────────────── */

/** A player's pass points in `season`: a stale key reads as 0, and so does no key while the season still waits for its roll. */
export function effectiveSeasonXp(
  user: { seasonXp: number; seasonKey: string | null },
  season: Pick<SeasonInfo, 'key'> & { unrolled?: boolean },
): number {
  return (user.seasonKey === null ? !season.unrolled : user.seasonKey === season.key) ? user.seasonXp : 0
}

/** A player's pass points in the season on show. Under SEASON_PREVIEW the pile as it stands. */
export async function readSeasonXp(userId: number, season: Pick<SeasonInfo, 'key' | 'preview' | 'unrolled'>): Promise<number> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { seasonXp: true, seasonKey: true } })
  if (!user) return 0
  return season.preview ? user.seasonXp : effectiveSeasonXp(user, season)
}
