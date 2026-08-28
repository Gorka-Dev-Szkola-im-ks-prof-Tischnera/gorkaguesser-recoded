import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { utcDayKey } from '@/lib/dayUtils'
import { isSolved } from '@/lib/puzzle'

export const dynamic = 'force-dynamic'

const schema = z.object({
  /** `slots[i]` is the source tile the player has placed in position `i`. */
  slots: z.array(z.number().int().min(0).max(63)).min(4).max(64),
  moveCount: z.number().int().min(0).max(100_000),
})

/**
 * The jigsaw half is finished: stamp the assembly time.
 *
 * ── What this does and does not defend ──────────────────────────────────────
 * The arrangement is checked (`isSolved`), so you cannot claim an assembly you
 * did not make. The elapsed time is taken from the server's own `startedAt`, so
 * it cannot be shortened by a lying client.
 *
 * What is NOT defensible is a client that computes the solved arrangement
 * immediately and posts it — the sheet is on screen, so the answer is on screen.
 * That is accepted knowingly: the assembly time feeds a friends scoreboard and
 * nothing else. Every coin, gem and XP this feature pays comes from the location
 * guess, which is scored server-side against coordinates the client never sees.
 * Spending effort on anti-cheat here would protect a bragging right at the cost
 * of a worse game for everyone.
 */
export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = Number(session.user.id)

  const body = schema.safeParse(await req.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })

  const puzzle = await prisma.dailyPuzzle.findUnique({
    where: { date: utcDayKey() },
    select: { id: true, cols: true, rows: true },
  })
  if (!puzzle) return NextResponse.json({ error: 'PUZZLE_NOT_READY' }, { status: 404 })

  if (body.data.slots.length !== puzzle.cols * puzzle.rows) {
    return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })
  }
  if (!isSolved(body.data.slots)) {
    return NextResponse.json({ error: 'NOT_SOLVED' }, { status: 400 })
  }

  const attempt = await prisma.puzzleAttempt.findUnique({
    where: { userId_puzzleId: { userId, puzzleId: puzzle.id } },
    select: { id: true, startedAt: true, assembledAt: true },
  })
  if (!attempt) return NextResponse.json({ error: 'NOT_STARTED' }, { status: 409 })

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
    data: { assembledAt: now, assembleMs, moveCount: body.data.moveCount },
  })

  return NextResponse.json({ assembleMs, alreadyAssembled: false })
}
