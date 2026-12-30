import { prisma } from '@/lib/prisma'
import { Prisma } from '@/lib/generated/prisma/client'
import type { YearReview } from '@/lib/apiTypes'
import { floorLabel, type Building, type Floor } from '@/lib/constants'
import { payoutSeason } from '@/lib/grants'
import { passPointsKey } from '@/lib/seasonPass'

/**
 * Points, games and wins per player and period (PlayerPeriodStat): what the
 * rankings are made of.
 *
 * `User.totalScore`, `gamesPlayed` and `wins` are all-time and nothing zeroes
 * them. A season, a month and a year each have their own row per player,
 * written next to every payout that counts (a solo game, a versus match against
 * people; bot matches never did). A new season or month starts by itself,
 * because it has no rows yet.
 *
 * "wins" means matches won against people. `User.wins` also counts every solo
 * game that scored anything, which says nothing in a ranking.
 *
 * Months and years are UTC, like every other day in the app (lib/dayUtils.ts).
 *
 * No 'server-only' import: the socket server pays through this too.
 */

export type PeriodKey = `season:${string}` | `month:${string}` | `year:${string}`

export const seasonPeriod = (seasonKey: string): PeriodKey => `season:${seasonKey}`
/** "month:2026-12" of a moment. */
export const monthPeriod = (now: Date): PeriodKey => `month:${now.toISOString().slice(0, 7)}`
/** "year:2026" of a moment. */
export const yearPeriod = (now: Date): PeriodKey => `year:${now.toISOString().slice(0, 4)}`

/**
 * Un-awaited write that counts one finished game in its season, month and
 * year, to spread into the `$transaction` that pays for it, after `grant.op`:
 * the game then counts for the same season as its pass points, also when the
 * season changes at that very moment. Under SEASON_PREVIEW, and when the
 * season could not be read, the season is left out.
 */
export function periodStatOps(
  userId: number,
  game: { points: number; won: boolean },
  season: { key: string; preview: boolean } | null | undefined,
  now: Date,
): Prisma.PrismaPromise<number>[] {
  const key = passPointsKey(season)
  const periods = [
    Prisma.sql`${monthPeriod(now)}::text`,
    Prisma.sql`${yearPeriod(now)}::text`,
    ...(key ? [Prisma.sql`'season:' || ${payoutSeason(key)}`] : []),
  ]
  return [prisma.$executeRaw`
    INSERT INTO "PlayerPeriodStat" ("userId", period, points, games, wins, "updatedAt")
    SELECT u.id, p, ${game.points}::int, 1, ${game.won ? 1 : 0}::int, ${now}::timestamp
      FROM "User" u CROSS JOIN LATERAL unnest(ARRAY[${Prisma.join(periods)}]) p
     WHERE u.id = ${userId}
    ON CONFLICT ("userId", period) DO UPDATE SET
      points = "PlayerPeriodStat".points + EXCLUDED.points,
      games = "PlayerPeriodStat".games + 1,
      wins = "PlayerPeriodStat".wins + EXCLUDED.wins,
      "updatedAt" = EXCLUDED."updatedAt"`]
}

/* ── Boards ────────────────────────────────────────────────────────────────── */

/**
 * Who stands before whom, for a period's rows `p` and their accounts `u`: more
 * points, then more wins, then fewer games, then the older account. It never
 * ties, so a place is one number everywhere: the live board, the archive of a
 * season, the best of the month and "Twoje miejsce" can not disagree.
 */
export const BOARD_ORDER = Prisma.sql`p.points DESC, p.wins DESC, p.games ASC, u."createdAt" ASC, u.id ASC`

/** Who is on a period's board at all: played in it, and is not banned. */
export const onBoard = (period: PeriodKey) => Prisma.sql`p.period = ${period} AND p.games > 0 AND NOT u."isBanned"`

/** What a board can be sorted by. Level and coins are the account's, the rest is the period's. */
const SORT_VALUE = {
  points: Prisma.sql`p.points`,
  games: Prisma.sql`p.games`,
  wins: Prisma.sql`p.wins`,
  average: Prisma.sql`p.points::float8 / p.games`,
  level: Prisma.sql`u.level`,
  coins: Prisma.sql`u.coins`,
}
export type BoardSort = keyof typeof SORT_VALUE

function orderBy(sort: BoardSort): Prisma.Sql {
  // Everybody starts a season on level 1, so the XP inside the level decides first.
  const finer = sort === 'level' ? Prisma.sql`u.experience DESC, ` : Prisma.empty
  return Prisma.sql`${SORT_VALUE[sort]} DESC, ${finer}${BOARD_ORDER}`
}

export interface BoardRow {
  id: number
  rank: number
  points: number
  games: number
  wins: number
  /** What the board is sorted by. */
  value: number
  username: string
  displayName: string
  avatarUrl: string | null
  level: number
  coins: number
  isAdmin: boolean
  isModerator: boolean
}

export interface Board {
  total: number
  rows: BoardRow[]
  /** The caller's own row, also when it is not on this page. Null when they are not on the board. */
  mine: BoardRow | null
  /** The row right above the caller's. Null for the first place. */
  above: BoardRow | null
}

/**
 * One page of a period's board with the caller's own row, in one statement: one
 * snapshot, so a place always matches the row's position. It reads only the
 * rows of its period (index on period and points).
 */
export async function periodBoard(
  period: PeriodKey,
  { sort, page, pageSize, callerId }: { sort: BoardSort; page: number; pageSize: number; callerId: number | null },
): Promise<Board> {
  const from = (page - 1) * pageSize
  const lines = await prisma.$queryRaw<BoardLine[]>`
    WITH board AS (
      SELECT u.id, p.points, p.games, p.wins, ${SORT_VALUE[sort]} AS value,
             (ROW_NUMBER() OVER (ORDER BY ${orderBy(sort)}))::int AS rank
        FROM "PlayerPeriodStat" p JOIN "User" u ON u.id = p."userId"
       WHERE ${onBoard(period)}
    )
    SELECT size.total, b.*, u.username, u."displayName", u."avatarUrl", u.level, u.coins, u."isAdmin", u."isModerator"
      FROM (SELECT COUNT(*)::int AS total, MAX(rank) FILTER (WHERE id = ${callerId}::int) AS mine FROM board) size
      LEFT JOIN board b ON (b.rank > ${from} AND b.rank <= ${from + pageSize}) OR b.rank IN (size.mine, size.mine - 1)
      LEFT JOIN "User" u ON u.id = b.id
     ORDER BY b.rank`
  return readBoard(lines, { from, pageSize, callerId })
}

/** A line of a board query. */
export type BoardLine = (BoardRow & { total: number }) | { total: number; id: null }

/**
 * What a board query answers, sorted out: the page, the caller's row and the
 * one above it. Every line carries the total; a board with nothing to show is
 * one line with nobody on it.
 */
export function readBoard(
  lines: BoardLine[],
  { from, pageSize, callerId }: { from: number; pageSize: number; callerId: number | null },
): Board {
  const rows = lines.filter((r): r is BoardRow & { total: number } => r.id !== null)
  const mine = rows.find((r) => r.id === callerId) ?? null
  return {
    total: lines[0]?.total ?? 0,
    rows: rows.filter((r) => r.rank > from && r.rank <= from + pageSize),
    mine,
    above: mine ? (rows.find((r) => r.rank === mine.rank - 1) ?? null) : null,
  }
}

/** A player's place on a period's board, or null when they are not on it. Cheaper than the board when nobody else's row is needed. */
export async function periodPlace(period: PeriodKey, userId: number, sort: BoardSort = 'points'): Promise<number | null> {
  const rows = await prisma.$queryRaw<{ rank: number }[]>`
    SELECT b.rank FROM (
      SELECT u.id, (ROW_NUMBER() OVER (ORDER BY ${orderBy(sort)}))::int AS rank
        FROM "PlayerPeriodStat" p JOIN "User" u ON u.id = p."userId"
       WHERE ${onBoard(period)}
    ) b WHERE b.id = ${userId}`
  return rows[0]?.rank ?? null
}

/** How many players are on a period's board. */
export async function periodPlayers(period: PeriodKey): Promise<number> {
  const rows = await prisma.$queryRaw<{ n: number }[]>`
    SELECT COUNT(*)::int AS n FROM "PlayerPeriodStat" p JOIN "User" u ON u.id = p."userId" WHERE ${onBoard(period)}`
  return rows[0]?.n ?? 0
}

/* ── The year in numbers ───────────────────────────────────────────────────── */

/** Rounds on a floor before its average says anything. */
const FLOOR_MIN_ROUNDS = 3

/**
 * The floor a player guesses best on that year: the highest average of their
 * solo rounds. Written the way the game writes floors ("P2").
 */
async function bestFloor(userId: number, year: number): Promise<string | null> {
  const rows = await prisma.$queryRaw<{ building: string; floor: number }[]>`
    SELECT pano.building, pano.floor
      FROM "GameSession" g
      JOIN "GameRound" r ON r."sessionId" = g.id
      JOIN "Panorama" pano ON pano.id = r."panoramaId"
     WHERE g."userId" = ${userId} AND g.status = 'completed'
       AND g."completedAt" >= ${new Date(Date.UTC(year, 0, 1))}::timestamp
       AND g."completedAt" < ${new Date(Date.UTC(year + 1, 0, 1))}::timestamp
     GROUP BY pano.building, pano.floor
    HAVING COUNT(*) >= ${FLOOR_MIN_ROUNDS}
     ORDER BY AVG(r.score) DESC, COUNT(*) DESC, pano.building, pano.floor
     LIMIT 1`
  const best = rows[0]
  return best ? floorLabel(best.building as Building, best.floor as Floor) : null
}

/** The year of one player for the welcome cards (lib/welcome.ts); null when they did not play in it. */
export async function yearReview(userId: number, year: number): Promise<YearReview | null> {
  const period: PeriodKey = `year:${year}`
  const row = await prisma.playerPeriodStat.findUnique({ where: { userId_period: { userId, period } } })
  if (!row || row.games <= 0) return null
  const rank = await periodPlace(period, userId)
  if (rank === null) return null
  return { year, rank, games: row.games, wins: row.wins, points: row.points, floor: await bestFloor(userId, year) }
}
