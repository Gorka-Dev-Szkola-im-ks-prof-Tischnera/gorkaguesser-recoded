import { prisma } from '@/lib/prisma'
import { loadCosmetics, NO_COSMETICS } from '@/lib/cosmetics'
import type { PlayerCosmetics } from '@/lib/playerCosmetics'
import { seasonLabel } from '@/lib/seasonPass'

/**
 * The ranking queries, shared by the page (which server-renders the first
 * 20 rows so the HTML a crawler gets IS the ranking) and by GET
 * /api/leaderboard (which serves every later sort, page and season switch).
 *
 * Server-only: it imports the Prisma client. Client code imports the types
 * from here with `import type`, which erases at build time.
 */

export const LEADERBOARD_SORTS = ['level', 'totalScore', 'coins', 'gamesPlayed'] as const
export type LeaderboardSort = (typeof LEADERBOARD_SORTS)[number]

export function isLeaderboardSort(value: string): value is LeaderboardSort {
  return (LEADERBOARD_SORTS as readonly string[]).includes(value)
}

export const LEADERBOARD_PAGE_SIZE = 20

const SORT_LABELS: Record<LeaderboardSort, string> = {
  level: 'Poziom',
  totalScore: 'Wynik',
  coins: 'Monety',
  gamesPlayed: 'Gry',
}

export interface LeaderboardEntry {
  id: number
  username: string
  displayName: string
  avatarUrl: string | null
  frameEffect: string | null
  level: number
  totalScore: number
  coins: number
  gamesPlayed: number
  wins?: number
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
  sort: LeaderboardSort
  sortLabel: string
  /** The caller's position on this board, or null for a guest or a player
   *  who has not played this season. */
  callerRank: number | null
  /** The caller's own row, also when it is not on the requested page. */
  callerEntry: LeaderboardEntry | null
  season: LeaderboardSeason | null
}

/**
 * Who is on the live board at all.
 *
 * A season reset puts every account back to level 1 with no games and no score,
 * so an account whose owner last played two seasons ago is indistinguishable
 * from one that registered this morning: both sit at the reset values and both
 * used to fill page after page of the ranking. Playing one game is what puts a
 * player in this season's ranking, which is also the rule the bot's ELO ladder
 * already applies to `botMatchesPlayed` for the same reason.
 *
 * Coins survive a reset, so the coins sort would otherwise be the one place
 * those accounts still outranked everybody. The filter is on the board, not on
 * the sort, so every column shows the same set of players.
 */
const RANKED = { isBanned: false, gamesPlayed: { gt: 0 } } as const

const ROW_SELECT = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
  level: true,
  totalScore: true,
  coins: true,
  gamesPlayed: true,
  isAdmin: true,
  isModerator: true,
} as const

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

/** The live (current season) board, one page of it. */
export async function getLiveLeaderboard({
  sort,
  page,
  callerId,
}: {
  sort: LeaderboardSort
  page: number
  callerId: number | null
}): Promise<LeaderboardPayload> {
  const limit = LEADERBOARD_PAGE_SIZE

  /* Three reads in one round; the pool is capped at three connections. The
     caller's own row comes back with the full row select, because the sticky
     "your row" bar needs it exactly when the caller is NOT on this page. */
  const [total, users, callerUser] = await Promise.all([
    prisma.user.count({ where: RANKED }),
    prisma.user.findMany({
      where: RANKED,
      orderBy: { [sort]: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      select: ROW_SELECT,
    }),
    callerId
      ? prisma.user.findUnique({ where: { id: callerId }, select: { ...ROW_SELECT, isBanned: true } })
      : Promise.resolve(null),
  ])

  // Caller rank. Counted among the same players the board lists, and left
  // null for a caller who has not played this season: they are not on the
  // board, so there is no position of theirs to report.
  let callerRank: number | null = null
  const callerRanked = callerUser !== null && !callerUser.isBanned && callerUser.gamesPlayed > 0
  if (callerUser && callerRanked) {
    const allAbove = await prisma.user.count({
      where: { ...RANKED, [sort]: { gt: callerUser[sort] } },
    })
    callerRank = allAbove + 1
  }

  // What every row plus the caller wears: one query (lib/cosmetics.ts).
  const rows = callerUser && callerRanked ? [...users, callerUser] : users
  const looks = await loadCosmetics(rows.map((u) => u.id))

  const toEntry = (u: (typeof users)[number], rank: number): LeaderboardEntry => ({
    id: u.id,
    username: u.username,
    displayName: u.displayName || u.username,
    avatarUrl: u.avatarUrl,
    level: u.level,
    totalScore: u.totalScore,
    coins: u.coins,
    gamesPlayed: u.gamesPlayed,
    isAdmin: u.isAdmin,
    isModerator: u.isModerator,
    rank,
    ...flatLook(looks.get(u.id) ?? NO_COSMETICS),
  })

  const entries = users.map((u, i) => toEntry(u, (page - 1) * limit + i + 1))
  const callerEntry =
    callerUser && callerRank !== null
      ? entries.find((e) => e.id === callerUser.id) ?? toEntry(callerUser, callerRank)
      : null

  return {
    users: entries,
    total,
    page,
    pages: Math.ceil(total / limit),
    sort,
    sortLabel: SORT_LABELS[sort],
    callerRank,
    callerEntry,
    season: null,
  }
}

/**
 * A finished season's frozen board, from its snapshot table. Null when the
 * season does not exist or has not ended yet.
 */
export async function getSeasonLeaderboard({
  seasonId,
  page,
}: {
  seasonId: number
  page: number
}): Promise<LeaderboardPayload | null> {
  const limit = LEADERBOARD_PAGE_SIZE
  const season = await prisma.season.findUnique({ where: { id: seasonId } })
  if (!season || season.endedAt === null) return null

  const [total, entries] = await Promise.all([
    prisma.seasonLeaderboardEntry.count({ where: { seasonId } }),
    prisma.seasonLeaderboardEntry.findMany({
      where: { seasonId },
      orderBy: { rank: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ])

  /* The snapshot froze the standings, not the look: an archived row wears
     what the player wears today, read live like every other chip. */
  const looks = await loadCosmetics(entries.map((e) => e.userId))

  return {
    users: entries.map((e) => ({
      id: e.userId,
      username: e.username,
      displayName: e.displayName || e.username,
      avatarUrl: e.avatarUrl,
      ...flatLook(looks.get(e.userId) ?? NO_COSMETICS),
      level: e.level,
      totalScore: e.totalScore,
      coins: 0,
      gamesPlayed: e.gamesPlayed,
      wins: e.wins,
      rank: e.rank,
      isAdmin: false,
      isModerator: false,
    })),
    total,
    page,
    pages: Math.ceil(total / limit),
    sort: 'level',
    sortLabel: SORT_LABELS.level,
    callerRank: null,
    callerEntry: null,
    season: {
      id: season.id,
      number: season.number,
      label: seasonLabel(season.name || String(season.number)),
      startedAt: season.startedAt.toISOString(),
      endedAt: season.endedAt.toISOString(),
    },
  }
}
