import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { utcDayKey } from '@/lib/dayUtils'

export const dynamic = 'force-dynamic'

/**
 * Begin today's attempt, and hand back the scramble to lay the board out with.
 *
 * The clock starts here, server-side. `startedAt` is what every duration is
 * measured against, so a client that lies about elapsed time cannot beat one
 * that does not.
 *
 * One attempt per player per day, enforced by the `@@unique([userId, puzzleId])`
 * index rather than a read-then-write check — so a double-tap on a slow
 * connection resumes the existing attempt instead of resetting the clock.
 */
export async function POST() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = Number(session.user.id)

  const puzzle = await prisma.dailyPuzzle.findUnique({
    where: { date: utcDayKey() },
    select: { id: true, permutation: true, generatedAt: true, cols: true, rows: true },
  })
  if (!puzzle?.generatedAt) {
    return NextResponse.json({ error: 'PUZZLE_NOT_READY' }, { status: 404 })
  }

  const attempt = await prisma.puzzleAttempt.upsert({
    where: { userId_puzzleId: { userId, puzzleId: puzzle.id } },
    create: { userId, puzzleId: puzzle.id },
    // Deliberately empty: re-starting must never reset the clock or wipe
    // guesses already used.
    update: {},
    select: {
      startedAt: true, assembledAt: true, settledAt: true,
      guessesUsed: true, bestScore: true, solved: true, moveCount: true,
    },
  })

  /* The scramble IS the board, and the player can see it on screen anyway — the
     sheet is served pre-shuffled. Sending it here just saves the client from
     having to infer tile order from pixels. */
  let permutation: number[] = []
  try {
    const parsed: unknown = JSON.parse(puzzle.permutation)
    if (Array.isArray(parsed)) permutation = parsed.filter((n): n is number => typeof n === 'number')
  } catch {
    /* JSON-as-TEXT column; an unparseable value means a broken generation */
  }
  if (permutation.length !== puzzle.cols * puzzle.rows) {
    return NextResponse.json({ error: 'PUZZLE_CORRUPT' }, { status: 500 })
  }

  return NextResponse.json({
    permutation,
    startedAt: attempt.startedAt.toISOString(),
    assembledAt: attempt.assembledAt?.toISOString() ?? null,
    settledAt: attempt.settledAt?.toISOString() ?? null,
    guessesUsed: attempt.guessesUsed,
    bestScore: attempt.bestScore,
    solved: attempt.solved,
    moveCount: attempt.moveCount,
  })
}
