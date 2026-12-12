import { prisma } from '@/lib/prisma'
import { seasonLabel } from '@/lib/seasonPass'

/**
 * Which season is running, from the database.
 *
 * Seasons are Season rows (seeded by prisma/seedSummerRewards.ts and
 * prisma/seedSeasonPlanLekcji.ts). The live one is the row with the latest
 * `startsAt` that has already started and is not archived (`endedAt` set by
 * the admin season reset). Nothing has to flip at midnight: on 2027-01-01
 * (00:00 Warsaw time) "Plan lekcji" simply becomes the latest started season.
 *
 * SEASON_PREVIEW=<key> forces a season on a test server (for example
 * SEASON_PREVIEW=plan-lekcji before it starts). It changes what every page and
 * the pass show (name, dates, the track of that key). The pass-point pile is
 * read-only to the preview: nothing zeroes or re-stamps `User.seasonKey` while
 * it is set, points earned meanwhile are only added on top, and turning the
 * preview off leaves the live progress where it was.
 *
 * Pass points. `User.seasonXp` holds the points of the season named by
 * `User.seasonKey` (null means the live season: new accounts start there).
 * Rolling to a new season keeps claims, inventory and the account level; only
 * the points go back to zero, lazily:
 *   - every read treats a stale key as 0 (`effectiveSeasonXp`),
 *   - every award site runs `seasonXpSyncOps` first in its transaction, which
 *     zeroes a stale row before the increment (and does nothing under
 *     SEASON_PREVIEW, see `passPointsKey`),
 *   - and the first `currentSeason()` that sees a newly started season resets
 *     every stale row once (`Season.rolledAt`), as a backstop for any write
 *     that only adds `seasonXp: { increment }`.
 *
 * No 'server-only' import: the socket server (tsx, plain Node) reaches this
 * through lib/grants.ts.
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
  /** Set when the admin season reset archived this season's leaderboard. */
  endedAt: Date | null
  /** True when SEASON_PREVIEW picked it. */
  preview: boolean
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
  rolledAt: Date | null
}

const SEASON_SELECT = {
  id: true, number: true, key: true, name: true, startsAt: true, endsAt: true, endedAt: true, rolledAt: true,
} as const

const CACHE_MS = 60_000
// On globalThis so the Next route bundles and the socket server (one Node
// process, separate module instances) share one season, and the admin reset's
// invalidateSeasonCache() also reaches the socket side (as in lib/cosmetics.ts).
const store = globalThis as unknown as {
  __ggSeasonCache?: { value: SeasonInfo; at: number } | null
  __ggSeasonPreviewWarned?: boolean
}

function toInfo(row: SeasonRow, preview: boolean): SeasonInfo {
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

/**
 * Reset every stale pass-point row once, the first time a season is seen live.
 * Idempotent: it only touches rows whose key is not this season's, so running
 * it twice (two processes at once) changes nothing the second time.
 */
async function rollIfNeeded(row: SeasonRow, now: Date): Promise<void> {
  if (row.rolledAt || row.startsAt > now) return
  try {
    await prisma.$transaction([
      prisma.user.updateMany({
        where: { OR: [{ seasonKey: null }, { seasonKey: { not: row.key } }] },
        data: { seasonXp: 0, seasonKey: row.key },
      }),
      prisma.season.updateMany({ where: { id: row.id, rolledAt: null }, data: { rolledAt: now } }),
    ])
  } catch (err) {
    // Reads still treat stale keys as 0; the next refresh tries again.
    console.error('[season roll]', err instanceof Error ? err.message : err)
  }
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
      startsAt: new Date(0), endsAt: null, endedAt: null, preview: false,
    }
  }
  await rollIfNeeded(row, now)
  return toInfo(row, false)
}

/** The live season, cached for a minute per process. */
export async function currentSeason(): Promise<SeasonInfo> {
  const nowMs = Date.now()
  const cached = store.__ggSeasonCache
  if (cached && nowMs - cached.at < CACHE_MS) return cached.value
  const value = await loadCurrentSeason(new Date(nowMs))
  store.__ggSeasonCache = { value, at: nowMs }
  return value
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

/** A player's pass points in `seasonKey`: a stale key reads as 0. */
export function effectiveSeasonXp(
  user: { seasonXp: number; seasonKey: string | null },
  seasonKey: string,
): number {
  return user.seasonKey === null || user.seasonKey === seasonKey ? user.seasonXp : 0
}

/**
 * The key an award site may sync pass points to, or undefined when it must
 * only increment: under SEASON_PREVIEW (a test server previewing another
 * season must never zero or re-stamp the live pile) and when the season could
 * not be read (currentSeasonSafe() returned null).
 */
export function passPointsKey(season: Pick<SeasonInfo, 'key' | 'preview'> | null | undefined): string | undefined {
  return season && !season.preview ? season.key : undefined
}

/**
 * Zero a player's pass points when they still belong to another season, and
 * stamp the live key. Put it BEFORE the update that increments `seasonXp`, in
 * the same `$transaction`, so the increment lands on a fresh pile. Matches no
 * row in the usual case. A null key is left alone: it already means "live".
 * Prefer `seasonXpSyncOps`, which honours SEASON_PREVIEW.
 */
export function seasonXpSyncOp(userId: number, seasonKey: string) {
  return prisma.user.updateMany({
    where: { id: userId, seasonKey: { not: seasonKey } },
    data: { seasonXp: 0, seasonKey },
  })
}

/**
 * `seasonXpSyncOp` as a list to spread into a `$transaction` array: empty when
 * `passPointsKey(season)` is undefined (SEASON_PREVIEW, or no season).
 */
export function seasonXpSyncOps(
  userId: number,
  season: Pick<SeasonInfo, 'key' | 'preview'> | null | undefined,
): ReturnType<typeof seasonXpSyncOp>[] {
  const key = passPointsKey(season)
  return key ? [seasonXpSyncOp(userId, key)] : []
}

/**
 * A player's live pass points, persisting the lazy reset when their pile is
 * from an older season. Under SEASON_PREVIEW it only reads: the pile is shown
 * as it stands and nothing is zeroed.
 */
export async function readSeasonXp(userId: number, season: Pick<SeasonInfo, 'key' | 'preview'>): Promise<number> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { seasonXp: true, seasonKey: true } })
  if (!user) return 0
  if (season.preview) return user.seasonXp
  if (user.seasonKey !== null && user.seasonKey !== season.key) {
    await seasonXpSyncOp(userId, season.key)
    return 0
  }
  return user.seasonXp
}
