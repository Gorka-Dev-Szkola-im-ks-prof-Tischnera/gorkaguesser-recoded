import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireBot } from '@/lib/botAuth'
import { allowBotRead } from '@/lib/botRateLimit'
import { utcDayKey, nextUtcMidnight } from '@/lib/dayUtils'
import { displayStreak } from '@/lib/streak'
import { eloTitle, eloChevron } from '@/lib/bots/elo'
import { formatPuzzleTime } from '@/lib/puzzle'

export const dynamic = 'force-dynamic'

/**
 * Every ladder the bot can render, behind one endpoint.
 *
 * Three of the four are new views rather than new data: `elo` finally ranks by
 * the `botElo` column, which has had an index waiting on it since the bot
 * ladder shipped and nothing that ordered by it; `streak` ranks a number the
 * site only ever showed one player at a time; `puzzle` opens today's board past
 * the friends list. `global` is the same query the website's own leaderboard
 * runs, so the two never disagree.
 */

const GLOBAL_SORTS = ['level', 'totalScore', 'coins', 'gamesPlayed'] as const
type GlobalSort = (typeof GLOBAL_SORTS)[number]

const BOARDS = ['global', 'elo', 'puzzle', 'streak'] as const
type Board = (typeof BOARDS)[number]

const CARD = {
  username: true,
  displayName: true,
  avatarUrl: true,
} as const

/** Yesterday's UTC day key. */
function previousDayKey(now: Date): string {
  return utcDayKey(new Date(now.getTime() - 86_400_000))
}

export async function GET(request: Request) {
  const denied = requireBot(request)
  if (denied) return denied
  if (!allowBotRead()) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 })

  const { searchParams } = new URL(request.url)
  const board = (searchParams.get('board') ?? 'global') as Board
  const sort = (searchParams.get('sort') ?? 'level') as GlobalSort
  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1') || 1)
  const limit = Math.min(25, Math.max(1, parseInt(searchParams.get('limit') ?? '10') || 10))
  const skip = (page - 1) * limit

  if (!BOARDS.includes(board)) {
    return NextResponse.json({ error: 'INVALID_BOARD' }, { status: 400 })
  }
  if (board === 'global' && !GLOBAL_SORTS.includes(sort)) {
    return NextResponse.json({ error: 'INVALID_SORT' }, { status: 400 })
  }

  try {
    const season = await prisma.season.findFirst({
      where: { endedAt: null },
      orderBy: { number: 'desc' },
      select: { number: true, startedAt: true },
    })
    const seasonPayload = season ? { number: season.number, startedAt: season.startedAt } : null

    if (board === 'global') {
      const where = { isBanned: false }
      const [total, rows] = await Promise.all([
        prisma.user.count({ where }),
        prisma.user.findMany({
          where,
          orderBy: { [sort]: 'desc' },
          skip,
          take: limit,
          select: { ...CARD, level: true, totalScore: true, coins: true, gamesPlayed: true, wins: true },
        }),
      ])

      return NextResponse.json({
        board,
        sort,
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
        season: seasonPayload,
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
      })
    }

    if (board === 'elo') {
      // Unplayed accounts all sit on the starting 1000, so without this filter
      // the top of the ladder would be whoever registered and never queued.
      const where = { isBanned: false, botMatchesPlayed: { gt: 0 } }
      const [total, rows] = await Promise.all([
        prisma.user.count({ where }),
        prisma.user.findMany({
          where,
          orderBy: [{ botElo: 'desc' }, { botMatchesWon: 'desc' }],
          skip,
          take: limit,
          select: { ...CARD, botElo: true, botPeakElo: true, botMatchesPlayed: true, botMatchesWon: true },
        }),
      ])

      return NextResponse.json({
        board,
        sort: 'botElo',
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
        season: seasonPayload,
        entries: rows.map((u, i) => ({
          rank: skip + i + 1,
          username: u.username,
          displayName: u.displayName || u.username,
          avatarUrl: u.avatarUrl,
          elo: u.botElo,
          peakElo: u.botPeakElo,
          matchesPlayed: u.botMatchesPlayed,
          matchesWon: u.botMatchesWon,
          title: eloTitle(u.botElo),
          chevron: eloChevron(u.botElo),
          value: u.botElo,
        })),
      })
    }

    if (board === 'streak') {
      // `dailyStreak` is a stored counter that nothing resets on a missed day —
      // `displayStreak` is what decides whether it is still alive. Filtering on
      // `streakLastDay` reproduces that rule in SQL, so a lapsed player cannot
      // sit at the top of the ladder forever on a number they stopped earning.
      const now = new Date()
      const where = {
        isBanned: false,
        streakLastDay: { in: [utcDayKey(now), previousDayKey(now)] },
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

      return NextResponse.json({
        board,
        sort: 'dailyStreak',
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
        season: seasonPayload,
        entries: rows.map((u, i) => ({
          rank: skip + i + 1,
          username: u.username,
          displayName: u.displayName || u.username,
          avatarUrl: u.avatarUrl,
          streak: displayStreak(u, now),
          bestStreak: u.streakBest,
          value: displayStreak(u, now),
        })),
      })
    }

    // board === 'puzzle'
    const date = utcDayKey()
    const puzzle = await prisma.dailyPuzzle.findUnique({
      where: { date },
      select: { id: true, generatedAt: true },
    })

    if (!puzzle?.generatedAt) {
      return NextResponse.json({
        board,
        available: false,
        date,
        nextAt: nextUtcMidnight().toISOString(),
        page: 1,
        limit,
        total: 0,
        pages: 1,
        season: seasonPayload,
        entries: [],
      })
    }

    const where = {
      puzzleId: puzzle.id,
      settledAt: { not: null },
      user: { isBanned: false },
    }
    const [total, rows] = await Promise.all([
      prisma.puzzleAttempt.count({ where }),
      prisma.puzzleAttempt.findMany({
        where,
        // Solved first, then score, then time — the order the composite index
        // [puzzleId, solved, totalMs] exists for.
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

    return NextResponse.json({
      board,
      available: true,
      date,
      nextAt: nextUtcMidnight().toISOString(),
      page,
      limit,
      total,
      pages: Math.max(1, Math.ceil(total / limit)),
      season: seasonPayload,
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
    })
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}
