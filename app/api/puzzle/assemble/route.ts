import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { utcDayKey } from '@/lib/dayUtils'
import { solveState } from '@/lib/puzzle'
import { BOARD_SELECT, parsePieces } from '@/lib/puzzleBoard'

export const dynamic = 'force-dynamic'

const schema = z.object({
  /** Where each piece ended up, in board coordinates. */
  placements: z
    .array(z.object({
      i: z.number().int().min(0).max(63),
      x: z.number().finite().min(-10).max(10),
      y: z.number().finite().min(-10).max(10),
    }))
    .min(4)
    .max(64),
  moveCount: z.number().int().min(0).max(100_000),
})

/**
 * The jigsaw is finished: stamp the assembly time.
 *
 * Optional now. The guess is open from the first second, so many attempts will
 * never call this — assembling is how you find out what you are looking at, plus
 * a bonus at settle time (`PUZZLE_ASSEMBLED_BONUS`), rather than a gate.
 *
 * ── What this does and does not defend ──────────────────────────────────────
 * The arrangement is re-checked against the stored home positions, so you cannot
 * claim an assembly you did not make. The elapsed time is taken from the
 * server's own `startedAt`, so it cannot be shortened by a lying client.
 *
 * What is NOT defensible is a client that computes the solved arrangement
 * immediately and posts it — the home positions are in the board payload,
 * because the pieces have to be drawn somewhere. That is accepted knowingly: the
 * assembly time feeds a scoreboard and a 20% bonus. Every coin, gem and XP this
 * feature pays is driven by the location guess, which is scored server-side
 * against coordinates the client never sees. Spending effort on anti-cheat here
 * would protect a bragging right at the cost of a worse game for everyone.
 */
export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = Number(session.user.id)

  const body = schema.safeParse(await req.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })

  const puzzle = await prisma.dailyPuzzle.findUnique({
    where: { date: utcDayKey() },
    select: BOARD_SELECT,
  })
  if (!puzzle) return NextResponse.json({ error: 'PUZZLE_NOT_READY' }, { status: 404 })

  const attempt = await prisma.puzzleAttempt.findUnique({
    where: { userId_puzzleId: { userId, puzzleId: puzzle.id } },
    select: { id: true, startedAt: true, assembledAt: true, variant: true },
  })
  if (!attempt) return NextResponse.json({ error: 'NOT_STARTED' }, { status: 409 })

  const pieces = parsePieces(attempt.variant === 1 ? puzzle.piecesB : puzzle.piecesA)
  if (pieces.length === 0) return NextResponse.json({ error: 'PUZZLE_CORRUPT' }, { status: 500 })
  if (body.data.placements.length !== pieces.length) {
    return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })
  }

  // Index by piece, so a client that reorders the array cannot smuggle a
  // mismatch past the length check.
  const byIndex = new Map(body.data.placements.map((p) => [p.i, p]))
  const pos: { x: number; y: number }[] = []
  const home: { x: number; y: number }[] = []
  for (const piece of pieces) {
    const placed = byIndex.get(piece.i)
    if (!placed) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })
    pos.push({ x: placed.x, y: placed.y })
    home.push({ x: piece.hx, y: piece.hy })
  }

  const state = solveState(pos, home)
  if (!state.solved) return NextResponse.json({ error: 'NOT_SOLVED', placed: state.placed }, { status: 400 })

  // Already stamped: return the existing time rather than restamping, so a
  // retry cannot make an assembly look slower (or faster) than it was.
  if (attempt.assembledAt) {
    return NextResponse.json({
      assembleMs: attempt.assembledAt.getTime() - attempt.startedAt.getTime(),
      alreadyAssembled: true,
    })
  }

  const now = new Date()
  const assembleMs = Math.max(0, now.getTime() - attempt.startedAt.getTime())

  await prisma.puzzleAttempt.update({
    where: { id: attempt.id },
    data: { assembledAt: now, assembleMs, moveCount: body.data.moveCount, piecesPlaced: state.placed },
  })

  return NextResponse.json({ assembleMs, alreadyAssembled: false })
}
