import { prisma } from '@/lib/prisma'
import { utcDayKey, nextUtcMidnight } from '@/lib/dayUtils'
import { displayStreak } from '@/lib/streak'
import { eloTitle, eloChevron } from '@/lib/bots/elo'
import { formatPuzzleTime } from '@/lib/puzzle'
import { currentSeasonSafe } from '@/lib/season'

/**
 * The four ladders the Discord bot can render.
 *
 * Three of them are new views rather than new data. `elo` finally orders by
 * `botElo`, which has had an index waiting on it since the bot ladder shipped
 * with nothing that ranked by it. `streak` ranks a number the site only ever
 * showed one player at a time. `puzzle` opens today's board past the friends
 * list. `global` runs the same query the website's own leaderboard does, so the
 * two can never disagree.
 *
 * Every board answers with one envelope, which is what lets the bot render all
 * four through a single function.
 */

export const GLOBAL_SORTS = ['level', 'totalScore', 'coins', 'gamesPlayed'] as const
export type GlobalSort = (typeof GLOBAL_SORTS)[number]

export const BOARDS = ['global', 'elo', 'puzzle', 'streak'] as const
export type Board = (typeof BOARDS)[number]

export interface BoardQuery {
  board: Board
  sort: GlobalSort
  page: number
  limit: number
}

export interface BoardEntry {
  rank: number
  username: string
  displayName: string
  avatarUrl: string | null
  value: number
  [key: string]: unknown
}

export interface BoardPayload {
  board: Board
  sort: string | null
  page: number
  limit: number
  total: number
  pages: number
  /**
   * The live season. `label` ("Sezon „Plan lekcji”") is what to show; `number`
   * is only an ordinal (and the key class points are booked under). Same shape
   * as /api/bot/health.
   */
  season: { number: number; startedAt: Date; key: string; name: string; label: string; endsAt: Date | null } | null
  available?: boolean
  date?: string
  nextAt?: string
  entries: BoardEntry[]
}

/** Name, display name and avatar — the three fields every board renders. */
const CARD = {
  username: true,
  displayName: true,
  avatarUrl: true,
} as const

/** Banned players are excluded from every public ranking in this app. */
const VISIBLE = { isBanned: false } as const

/**
 * The global board's own population: played at least once this season.
 *
 * A season reset zeroes level, score and games for everybody, so an account
 * nobody has touched since season one looks exactly like one that registered
 * today, and there were enough of them to fill the ranking. The ELO board below
 * has always drawn this line on `botMatchesPlayed`; this is the same line on
 * the same reasoning. The website's own leaderboard applies it too, so the two
 * still cannot disagree.
 */
const RANKED = { ...VISIBLE, gamesPlayed: { gt: 0 } } as const

function pages(total: number, limit: number): number {
  return Math.max(1, Math.ceil(total / limit))
}

async function liveSeason() {
  // By date (lib/season.ts): a pre-seeded future season is not live yet.
  const season = await currentSeasonSafe()
  return season && season.id > 0
    ? { number: season.number, startedAt: season.startsAt, key: season.key, name: season.name, label: season.label, endsAt: season.endsAt }
    : null
}

export async function loadBoard(query: BoardQuery): Promise<BoardPayload> {
  const season = await liveSeason()
  switch (query.board) {
    case 'elo':
      return eloBoard(query, season)
    case 'streak':
      return streakBoard(query, season)
    case 'puzzle':
      return puzzleBoard(query, season)
    default:
      return globalBoard(query, season)
  }
}

type Season = Awaited<ReturnType<typeof liveSeason>>

async function globalBoard({ sort, page, limit }: BoardQuery, season: Season): Promise<BoardPayload> {
  const skip = (page - 1) * limit

  const [total, rows] = await Promise.all([
    prisma.user.count({ where: RANKED }),
    prisma.user.findMany({
      where: RANKED,
      orderBy: { [sort]: 'desc' },
      skip,
      take: limit,
      select: { ...CARD, level: true, totalScore: true, coins: true, gamesPlayed: true, wins: true },
    }),
  ])

  return {
    board: 'global',
    sort,
    page,
    limit,
    total,
    pages: pages(total, limit),
    season,
    entries: rows.map((u, i) => ({
      rank: skip + i + 1,
      username: u.username,
      displayName: u.displayName || u.username,
      avatarUrl: u.avatarUrl,
      level: u.level,
      totalScore: u.totalScore,
      coins: u.coins,
      gamesPlayed: u.gamesPlayed,
      wins: u.wins,
      value: u[sort],
    })),
  }
}

async function eloBoard({ page, limit }: BoardQuery, season: Season): Promise<BoardPayload> {
  const skip = (page - 1) * limit
  // Unplayed accounts all sit on the starting 1000, so without this filter the
  // top of the ladder is whoever registered and never queued.
  const where = { ...VISIBLE, botMatchesPlayed: { gt: 0 } }

  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [{ botElo: 'desc' }, { botMatchesWon: 'desc' }],
      skip,
      take: limit,
      select: { ...CARD, botElo: true, botMatchesPlayed: true },
    }),
  ])

  return {
    board: 'elo',
    sort: 'botElo',
    page,
    limit,
    total,
    pages: pages(total, limit),
    season,
    entries: rows.map((u, i) => ({
      rank: skip + i + 1,
      username: u.username,
      displayName: u.displayName || u.username,
      avatarUrl: u.avatarUrl,
      elo: u.botElo,
      matchesPlayed: u.botMatchesPlayed,
      title: eloTitle(u.botElo),
      chevron: eloChevron(u.botElo),
      value: u.botElo,
    })),
  }
}

async function streakBoard({ page, limit }: BoardQuery, season: Season): Promise<BoardPayload> {
  const skip = (page - 1) * limit
  const now = new Date()
  const yesterday = utcDayKey(new Date(now.getTime() - 86_400_000))

  // `dailyStreak` is a stored counter that nothing resets on a missed day --
  // `displayStreak` is what decides whether it is still alive. Filtering on
  // `streakLastDay` is that same rule expressed in SQL, so a run that died in
  // March cannot sit at the top of the ladder forever. It has to be a WHERE and
  // not a post-filter, or the pagination ends up full of holes.
  const where = {
    ...VISIBLE,
    streakLastDay: { in: [utcDayKey(now), yesterday] },
    dailyStreak: { gt: 0 },
  }

  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [{ dailyStreak: 'desc' }, { streakBest: 'desc' }],
      skip,
      take: limit,
      select: { ...CARD, dailyStreak: true, streakLastDay: true, streakBest: true },
    }),
  ])

  return {
    board: 'streak',
    sort: 'dailyStreak',
    page,
    limit,
    total,
    pages: pages(total, limit),
    season,
    entries: rows.map((u, i) => ({
      rank: skip + i + 1,
      username: u.username,
      displayName: u.displayName || u.username,
      avatarUrl: u.avatarUrl,
      streak: displayStreak(u, now),
      bestStreak: u.streakBest,
      value: displayStreak(u, now),
    })),
  }
}

async function puzzleBoard({ page, limit }: BoardQuery, season: Season): Promise<BoardPayload> {
  const skip = (page - 1) * limit
  const date = utcDayKey()
  const nextAt = nextUtcMidnight().toISOString()

  const puzzle = await prisma.dailyPuzzle.findUnique({
    where: { date },
    select: { id: true, generatedAt: true },
  })

  // Not an error: `generatedAt === null` means the generator has not run today,
  // which is an operational state the bot's /status is meant to surface.
  if (!puzzle?.generatedAt) {
    return {
      board: 'puzzle',
      sort: null,
      available: false,
      date,
      nextAt,
      page: 1,
      limit,
      total: 0,
      pages: 1,
      season,
      entries: [],
    }
  }

  const where = { puzzleId: puzzle.id, settledAt: { not: null }, user: VISIBLE }

  const [total, rows] = await Promise.all([
    prisma.puzzleAttempt.count({ where }),
    prisma.puzzleAttempt.findMany({
      where,
      // Solved first, then score, then time — the order the composite index
      // [puzzleId, solved, totalMs] exists for. Score before time on purpose:
      // it makes accuracy, not waking up at 00:01 UTC, the thing that wins.
      orderBy: [{ solved: 'desc' }, { bestScore: 'desc' }, { totalMs: 'asc' }],
      skip,
      take: limit,
      select: {
        bestScore: true,
        totalMs: true,
        solved: true,
        guessesUsed: true,
        user: { select: CARD },
      },
    }),
  ])

  return {
    board: 'puzzle',
    sort: 'bestScore',
    available: true,
    date,
    nextAt,
    page,
    limit,
    total,
    pages: pages(total, limit),
    season,
    entries: rows.map((a, i) => ({
      rank: skip + i + 1,
      username: a.user.username,
      displayName: a.user.displayName || a.user.username,
      avatarUrl: a.user.avatarUrl,
      score: a.bestScore,
      timeMs: a.totalMs,
      timeLabel: formatPuzzleTime(a.totalMs),
      solved: a.solved,
      guessesUsed: a.guessesUsed,
      value: a.bestScore,
    })),
  }
}
