import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { utcDayKey, nextUtcMidnight } from '@/lib/dayUtils'
import { getFriendIds } from '@/lib/friends'
import { PUZZLE_MAX_GUESSES, PUZZLE_SOLVE_THRESHOLD } from '@/lib/puzzle'

export const dynamic = 'force-dynamic'

/**
 * Today's jigsaw: the board, this player's progress, and how their friends did.
 *
 * What is deliberately NOT in this payload:
 *  - `permutation`, which is the answer key to the assembly
 *  - the panorama's coordinates, which are the answer to the guess
 * The sprite route serves the tiles already scrambled, and guesses are scored
 * server-side, so neither ever needs to reach the client.
 */
export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = Number(session.user.id)
  const date = utcDayKey()

  const puzzle = await prisma.dailyPuzzle.findUnique({
    where: { date },
    select: {
      id: true, date: true, cols: true, rows: true, sheetSize: true,
      generatedAt: true,
      panorama: { select: { building: true } },
    },
  })

  // No puzzle for today means the generator has not run. Say so plainly rather
  // than rendering an empty board — `scripts/generatePuzzle.ts` is a cron job,
  // and a missing day is an operational problem, not a player-facing state.
  if (!puzzle?.generatedAt) {
    return NextResponse.json({
      available: false,
      date,
      nextAt: nextUtcMidnight().toISOString(),
    })
  }

  const [attempt, friendIds] = await Promise.all([
    prisma.puzzleAttempt.findUnique({
      where: { userId_puzzleId: { userId, puzzleId: puzzle.id } },
      select: {
        startedAt: true, assembledAt: true, settledAt: true,
        assembleMs: true, totalMs: true, moveCount: true,
        guessesUsed: true, bestScore: true, solved: true,
        coinsEarned: true, gemsEarned: true, xpEarned: true,
      },
    }),
    getFriendIds(userId),
  ])

  /* The scoreboard is friends plus the player, never the whole playerbase: a
     global daily leaderboard would be a race won by whoever is awake at 00:01
     UTC, which is nobody's idea of fun. */
  const board = await prisma.puzzleAttempt.findMany({
    where: {
      puzzleId: puzzle.id,
      settledAt: { not: null },
      userId: { in: [...friendIds, userId] },
    },
    select: {
      userId: true, totalMs: true, bestScore: true, solved: true, guessesUsed: true,
      user: { select: { username: true, displayName: true, avatarUrl: true } },
    },
    // Solved first, then by score, then by time — the order the card renders in.
    orderBy: [{ solved: 'desc' }, { bestScore: 'desc' }, { totalMs: 'asc' }],
    take: 25,
  })

  return NextResponse.json({
    available: true,
    date: puzzle.date,
    cols: puzzle.cols,
    rows: puzzle.rows,
    sheetSize: puzzle.sheetSize,
    building: puzzle.panorama.building,
    spriteUrl: `/api/puzzle/${puzzle.date}/sprite`,
    nextAt: nextUtcMidnight().toISOString(),
    maxGuesses: PUZZLE_MAX_GUESSES,
    solveThreshold: PUZZLE_SOLVE_THRESHOLD,
    attempt: attempt ?? null,
    scoreboard: board.map((row) => ({
      username: row.user.username,
      displayName: row.user.displayName,
      avatarUrl: row.user.avatarUrl,
      isMe: row.userId === userId,
      totalMs: row.totalMs,
      bestScore: row.bestScore,
      solved: row.solved,
      guessesUsed: row.guessesUsed,
    })),
  })
}
