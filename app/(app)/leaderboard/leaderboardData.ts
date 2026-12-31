import { prisma } from '@/lib/prisma'
import { MONTH_SORTS, type MonthInfo, type MonthSort } from '@/lib/apiTypes'
import { loadCosmetics, NO_COSMETICS } from '@/lib/cosmetics'
import { Prisma } from '@/lib/generated/prisma/client'
import { closeFinishedMonths, monthInfo } from '@/lib/monthly'
import { monthPeriod, periodBoard, readBoard, seasonPeriod, type Board, type BoardLine, type BoardRow, type BoardSort } from '@/lib/periodStats'
import type { PlayerCosmetics } from '@/lib/playerCosmetics'
import { currentSeason } from '@/lib/season'
import { seasonLabel } from '@/lib/seasonPass'

/**
 * The ranking queries, shared by the page (which server-renders the first
 * 20 rows so the HTML a crawler gets IS the ranking) and by GET
 * /api/leaderboard (which serves every later sort, page and season switch).
 *
 * Three boards with one row shape: the running season, the running month, and
 * the archive of a finished season. The first two are made of what was played
 * in that time (lib/periodStats.ts), so `totalScore`, `gamesPlayed` and `wins`
 * of a row are the period's, never the account's all-time numbers.
 *
 * Server-only: it imports the Prisma client. Client code imports the types
 * from here with `import type`, which erases at build time.
 */

export const LEADERBOARD_SORTS = ['level', 'totalScore', 'coins', 'gamesPlayed'] as const
export type LeaderboardSort = (typeof LEADERBOARD_SORTS)[number]

export function isLeaderboardSort(value: string): value is LeaderboardSort {
  return (LEADERBOARD_SORTS as readonly string[]).includes(value)
}

export function isMonthSort(value: string): value is MonthSort {
  return (MONTH_SORTS as readonly string[]).includes(value)
}

export const LEADERBOARD_PAGE_SIZE = 20

const SORT_LABELS: Record<LeaderboardSort | MonthSort, string> = {
  level: 'Poziom',
  totalScore: 'Wynik',
  coins: 'Monety',
  gamesPlayed: 'Gry',
  points: 'Punkty',
  games: 'Gry',
  average: 'Średnia',
  wins: 'Wygrane',
}

/** The season's sorts by the names lib/periodStats.ts has for them. */
const SEASON_SORT: Record<LeaderboardSort, BoardSort> = {
  level: 'level',
  totalScore: 'points',
  coins: 'coins',
  gamesPlayed: 'games',
}

export interface LeaderboardEntry {
  id: number
  username: string
  displayName: string
  avatarUrl: string | null
  frameEffect: string | null
  level: number
  /** Points of the period the board shows. */
  totalScore: number
  /** 0 on the archive of a season: coins are not archived. */
  coins: number
  gamesPlayed: number
  /** Matches won against people in that period. */
  wins: number
  /** Place on this board in this sort. */
  rank: number
  isAdmin: boolean
  isModerator: boolean
  themeName?: string | null
  fontName?: string | null
  titleName?: string | null
  titleIcon?: string | null
  titleEffect?: string | null
  /** Everything the player wears (lib/cosmetics.ts), for <PlayerName> and the tag. */
  cosmetics: PlayerCosmetics
}

export interface LeaderboardSeason {
  id: number
  number: number
  /** "Sezon 2026/2027" or "Sezon „Plan lekcji”" (lib/seasonPass.ts seasonLabel). */
  label: string
  startedAt: string
  endedAt: string
}

export interface LeaderboardPayload {
  users: LeaderboardEntry[]
  total: number
  page: number
  pages: number
  /** What the rows are really sorted by. */
  sort: LeaderboardSort | MonthSort
  sortLabel: string
  /** The caller's position on this board, or null for a guest or a player
   *  who has not played in this period. */
  callerRank: number | null
  /** The caller's own row, also when it is not on the requested page. */
  callerEntry: LeaderboardEntry | null
  /** The place right above the caller, in the value this board is sorted by
   *  (an average is rounded), for "Do #N brakuje ...". Null for the first
   *  place, for a guest and for somebody who is not on the board. */
  callerAbove: { rank: number; value: number } | null
  /** Set on the archive of a finished season, null on the running boards. */
  season: LeaderboardSeason | null
  /** Set on the board of the month, null on every other one. */
  month: MonthInfo | null
}

/** The flat cosmetic fields a row has always carried, plus the whole look. */
function flatLook(c: PlayerCosmetics) {
  return {
    frameEffect: c.frameEffect,
    themeName: c.themeName,
    fontName: c.fontName,
    titleName: c.title?.name ?? null,
    titleIcon: c.title?.icon ?? null,
    titleEffect: c.title?.effect ?? null,
    cosmetics: c,
  }
}

/** A board from the database as the answer both callers send. One query more, for what everybody on it wears. */
async function toPayload(
  board: Board,
  { sort, page, season = null, month = null }: {
    sort: LeaderboardSort | MonthSort
    page: number
    season?: LeaderboardSeason | null
    month?: MonthInfo | null
  },
): Promise<LeaderboardPayload> {
  const looks = await loadCosmetics([...board.rows, ...(board.mine ? [board.mine] : [])].map((r) => r.id))
  const toEntry = (r: BoardRow): LeaderboardEntry => ({
    id: r.id,
    username: r.username,
    displayName: r.displayName || r.username,
    avatarUrl: r.avatarUrl,
    level: r.level,
    totalScore: r.points,
    coins: r.coins,
    gamesPlayed: r.games,
    wins: r.wins,
    rank: r.rank,
    isAdmin: r.isAdmin,
    isModerator: r.isModerator,
    ...flatLook(looks.get(r.id) ?? NO_COSMETICS),
  })
  return {
    users: board.rows.map(toEntry),
    total: board.total,
    page,
    pages: Math.ceil(board.total / LEADERBOARD_PAGE_SIZE),
    sort,
    sortLabel: SORT_LABELS[sort],
    callerRank: board.mine?.rank ?? null,
    callerEntry: board.mine ? toEntry(board.mine) : null,
    callerAbove: board.above ? { rank: board.above.rank, value: Math.round(board.above.value) } : null,
    season,
    month,
  }
}

/**
 * One page of the running season's board. Playing one game in the season is
 * what puts a player on it: without that line everybody who has not come back
 * since the last season would sit there on level 1.
 */
export async function getLiveLeaderboard({
  sort,
  page,
  callerId,
}: {
  sort: LeaderboardSort
  page: number
  callerId: number | null
}): Promise<LeaderboardPayload> {
  const season = await currentSeason()
  const board = await periodBoard(seasonPeriod(season.key), {
    sort: SEASON_SORT[sort], page, pageSize: LEADERBOARD_PAGE_SIZE, callerId,
  })
  return toPayload(board, { sort, page })
}

/** One page of the running month's board, which starts from zero on the first (UTC). */
export async function getMonthLeaderboard({
  sort,
  page,
  callerId,
}: {
  sort: MonthSort
  page: number
  callerId: number | null
}): Promise<LeaderboardPayload> {
  const now = new Date()
  // Before the answer is built: on the first of the month it says who won the last one.
  await closeFinishedMonths(now).catch((err) => console.error('[month]', err instanceof Error ? err.message : err))
  const month = await monthInfo(now)
  const board = await periodBoard(monthPeriod(now), { sort, page, pageSize: LEADERBOARD_PAGE_SIZE, callerId })
  return toPayload(board, { sort, page, month })
}

/** The order of an archive: `rank` is the final place, by points. */
const ARCHIVE_ORDER: Record<Exclude<LeaderboardSort, 'coins'>, { value: Prisma.Sql; order: Prisma.Sql }> = {
  totalScore: { value: Prisma.sql`e."totalScore"`, order: Prisma.sql`e.rank ASC` },
  level: { value: Prisma.sql`e.level`, order: Prisma.sql`e.level DESC, e.experience DESC, e.rank ASC` },
  gamesPlayed: { value: Prisma.sql`e."gamesPlayed"`, order: Prisma.sql`e."gamesPlayed" DESC, e.rank ASC` },
}

/**
 * A finished season's frozen board with everybody who played in it, from its
 * snapshot table. Null when the season does not exist or has not ended yet.
 *
 * The snapshot froze the standings, not the person: name, picture and look are
 * today's while the account exists, so the row leads to a profile that is
 * there. Coins are not archived; asked to sort by them it answers in the final
 * order, and `sort` says so.
 */
export async function getSeasonLeaderboard({
  seasonId,
  page,
  callerId = null,
  sort = 'totalScore',
}: {
  seasonId: number
  page: number
  callerId?: number | null
  sort?: LeaderboardSort
}): Promise<LeaderboardPayload | null> {
  const season = await prisma.season.findUnique({ where: { id: seasonId } })
  if (!season || season.endedAt === null) return null

  const by = sort === 'coins' ? 'totalScore' : sort
  const from = (page - 1) * LEADERBOARD_PAGE_SIZE
  const lines = await prisma.$queryRaw<BoardLine[]>`
    WITH board AS (
      SELECT e."userId" AS id, e."totalScore" AS points, e."gamesPlayed" AS games, e.wins, e.level,
             ${ARCHIVE_ORDER[by].value} AS value, e.username, e."displayName", e."avatarUrl",
             (ROW_NUMBER() OVER (ORDER BY ${ARCHIVE_ORDER[by].order}))::int AS rank
        FROM "SeasonLeaderboardEntry" e
       WHERE e."seasonId" = ${seasonId}
    )
    SELECT size.total, b.id, b.rank, b.points, b.games, b.wins, b.level, b.value, 0 AS coins,
           COALESCE(u.username, b.username) AS username, COALESCE(u."displayName", b."displayName") AS "displayName",
           CASE WHEN u.id IS NULL THEN b."avatarUrl" ELSE u."avatarUrl" END AS "avatarUrl",
           false AS "isAdmin", false AS "isModerator"
      FROM (SELECT COUNT(*)::int AS total, MAX(rank) FILTER (WHERE id = ${callerId}::int) AS mine FROM board) size
      LEFT JOIN board b ON (b.rank > ${from} AND b.rank <= ${from + LEADERBOARD_PAGE_SIZE}) OR b.rank IN (size.mine, size.mine - 1)
      LEFT JOIN "User" u ON u.id = b.id
     ORDER BY b.rank`

  return toPayload(readBoard(lines, { from, pageSize: LEADERBOARD_PAGE_SIZE, callerId }), {
    sort: by,
    page,
    season: {
      id: season.id,
      number: season.number,
      label: seasonLabel(season.name || String(season.number)),
      startedAt: season.startsAt.toISOString(),
      endedAt: season.endedAt.toISOString(),
    },
  })
}
