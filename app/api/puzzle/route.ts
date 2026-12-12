import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { utcDayKey, nextUtcMidnight } from '@/lib/dayUtils'
import { getFriendIds } from '@/lib/friends'
import { PUZZLE_MAX_GUESSES, PUZZLE_SOLVE_THRESHOLD } from '@/lib/puzzle'
import { bestGuess, buildReveal, REVEAL_SELECT } from '@/lib/puzzleReveal'
import { loadCosmetics } from '@/lib/cosmetics'

export const dynamic = 'force-dynamic'

/**
 * Today's jigsaw: its shape, this player's progress, and two scoreboards.
 *
 * What is deliberately NOT in this payload:
 *  - the piece list, which belongs to `/start` and is per-variant
 *  - the panorama's coordinates, which are the answer to the guess
 * The atlas is served already cut and shuffled, and guesses are scored
 * server-side, so neither ever needs to reach the client.
 *
 * The one exception is `reveal`, and only once `settledAt` is set: the run is
 * over, so the panorama and its place on the plan are no longer the answer to
 * anything. It is attached here as well as to the settling guess so that a
 * player who closes the tab and comes back still gets to see where they were.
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
      generatedAt: true, mode: true, pieceCount: true,
      // Cheap integers and one already-joined row. Read unconditionally so the
      // settled branch below needs no second query; `buildReveal` is only ever
      // called once the attempt is over.
      ...REVEAL_SELECT,
    },
  })

  // No puzzle for today means the generator has not run. Say so plainly rather
  // than rendering an empty board — `lib/puzzleScheduler.ts` builds a week ahead
  // every night, so a missing day is an operational problem, not a player-facing
  // state. A row still in the old swap-board shape reads the same way: it is not
  // playable by this client and `--force` regenerates it.
  if (!puzzle?.generatedAt || puzzle.mode !== 'scatter') {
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
        guessesUsed: true, bestScore: true, solved: true, guesses: true,
        coinsEarned: true, gemsEarned: true, xpEarned: true,
        variant: true, rerolledAt: true, piecesPlaced: true,
      },
    }),
    getFriendIds(userId),
  ])

  /* Two boards.
     Friends is the one that matters day to day: it is the small, real audience
     you actually compete with, and it was for a while the only one, on the
     argument that a global daily is a race won by whoever is awake at 00:01 UTC.
     That argument is only half right — it holds for a board sorted by finishing
     time, but the second board here is the day's field, and seeing where you
     land among everyone who played is the point of a daily. Both are offered
     and the player picks; neither is the default the other has to justify. */
  const rowSelect = {
    userId: true, totalMs: true, bestScore: true, solved: true, guessesUsed: true,
    assembledAt: true,
    user: { select: { username: true, displayName: true, avatarUrl: true } },
  }
  // Solved first, then by score, then by time — the order the card renders in.
  const rowOrder = [{ solved: 'desc' as const }, { bestScore: 'desc' as const }, { totalMs: 'asc' as const }]

  const [board, todayBoard] = await Promise.all([
    prisma.puzzleAttempt.findMany({
      where: { puzzleId: puzzle.id, settledAt: { not: null }, userId: { in: [...friendIds, userId] } },
      select: rowSelect,
      orderBy: rowOrder,
      take: 25,
    }),
    // Covered by @@index([puzzleId, solved, totalMs]).
    prisma.puzzleAttempt.findMany({
      where: { puzzleId: puzzle.id, settledAt: { not: null } },
      select: rowSelect,
      orderBy: rowOrder,
      take: 25,
    }),
  ])

  // Frames, name styles and tags for both boards in one query.
  const looks = await loadCosmetics([...board, ...todayBoard].map((r) => r.userId))

  const toRow = (row: (typeof board)[number]) => ({
    username: row.user.username,
    displayName: row.user.displayName,
    avatarUrl: row.user.avatarUrl,
    cosmetics: looks.get(row.userId) ?? null,
    isMe: row.userId === userId,
    totalMs: row.totalMs,
    bestScore: row.bestScore,
    solved: row.solved,
    guessesUsed: row.guessesUsed,
    assembled: row.assembledAt !== null,
  })

  // The raw guess list stays server-side; the reveal publishes the one pin the
  // result card is actually about.
  const { guesses: storedGuesses, ...attemptRow } = attempt ?? { guesses: '[]' }

  return NextResponse.json({
    available: true,
    date: puzzle.date,
    mode: puzzle.mode,
    pieceCount: puzzle.pieceCount,
    sheetSize: puzzle.sheetSize,
    building: puzzle.panorama.building,
    nextAt: nextUtcMidnight().toISOString(),
    maxGuesses: PUZZLE_MAX_GUESSES,
    solveThreshold: PUZZLE_SOLVE_THRESHOLD,
    rerollAvailable:
      puzzle.cropSizeB !== null && attempt?.rerolledAt == null && attempt?.settledAt == null,
    attempt: attempt ? attemptRow : null,
    // Only once the run is over. Before that this is the answer.
    reveal: attempt?.settledAt ? buildReveal(puzzle, attempt.variant) : null,
    bestGuess: attempt?.settledAt ? bestGuess(storedGuesses) : null,
    scoreboard: board.map(toRow),
    todayBoard: todayBoard.map(toRow),
  })
}
