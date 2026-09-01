import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { utcDayKey } from '@/lib/dayUtils'
import { BOARD_SELECT, boardPayload } from '@/lib/puzzleBoard'

export const dynamic = 'force-dynamic'

/**
 * Obróć kamerę — swap to the second crop, once per run.
 *
 * The crop heuristic occasionally lands on a stretch of blank wall. That is not
 * a hard puzzle, it is an unguessable one, and there is nothing a player can do
 * about it. So every day ships with a second window of the same panorama aimed
 * roughly a half-turn away, and this spends it.
 *
 * ── Pre-generated, not computed here ───────────────────────────────────────
 * Both variants are cut and packed by `scripts/generatePuzzle.ts`. Nothing in
 * this route touches a pixel: decoding a multi-megapixel panorama on a request
 * path would block the single libvips worker `server.ts` pins, which is exactly
 * what `lib/panoramaImage.ts` forbids. A reroll is a SELECT.
 *
 * ── The clock keeps running ────────────────────────────────────────────────
 * Deliberately does not reset `startedAt`. A better crop costs the seconds
 * already spent on the first one; otherwise rerolling would be free and
 * everyone would open with it.
 */
export async function POST() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = Number(session.user.id)

  const puzzle = await prisma.dailyPuzzle.findUnique({
    where: { date: utcDayKey() },
    select: { ...BOARD_SELECT, generatedAt: true, cropSizeB: true },
  })
  if (!puzzle?.generatedAt) return NextResponse.json({ error: 'PUZZLE_NOT_READY' }, { status: 404 })
  if (puzzle.cropSizeB === null) {
    // The generator could not find a second interesting window for this
    // panorama. A day with no reroll beats no day.
    return NextResponse.json({ error: 'NO_SECOND_VIEW' }, { status: 409 })
  }

  const attempt = await prisma.puzzleAttempt.findUnique({
    where: { userId_puzzleId: { userId, puzzleId: puzzle.id } },
    select: { id: true, settledAt: true, rerolledAt: true },
  })
  if (!attempt) return NextResponse.json({ error: 'NOT_STARTED' }, { status: 409 })
  if (attempt.settledAt) return NextResponse.json({ error: 'ALREADY_SETTLED' }, { status: 409 })

  const board = boardPayload(puzzle, 1)
  if (!board) return NextResponse.json({ error: 'PUZZLE_CORRUPT' }, { status: 500 })

  try {
    // `rerolledAt: null` in the where is the once-per-run guard, the same idiom
    // the settle in guess/route.ts uses: a second concurrent call matches no row
    // and throws P2025 rather than handing out a second reroll.
    await prisma.puzzleAttempt.update({
      where: { id: attempt.id, rerolledAt: null },
      data: { rerolledAt: new Date(), variant: 1 },
    })
  } catch {
    return NextResponse.json({ error: 'ALREADY_REROLLED' }, { status: 409 })
  }

  return NextResponse.json({ ...board, rerollUsed: true, rerollAvailable: false })
}
