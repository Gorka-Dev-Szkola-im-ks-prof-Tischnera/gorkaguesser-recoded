import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

/**
 * One day's piece atlas.
 *
 * Served from the database rather than a static file: the generator writes the
 * bytes into `DailyPuzzle.atlasA` / `atlasB`, which survives a redeploy that
 * wipes the filesystem and keeps `sharp` off every request path.
 *
 * The atlas is shuffled cells of ragged cut-outs on transparency, so the
 * assembled photograph never leaves the server. Anyone who fetches this gets
 * exactly what the board shows.
 *
 * Auth-gated, because a puzzle is a daily challenge and pre-fetching tomorrow's
 * would defeat it. Future dates are refused outright.
 *
 * ── Why variant B has its own gate ─────────────────────────────────────────
 * B is the same panorama seen in another direction. Two crops of one place is
 * materially more of the answer than one, so it is not simply available: the
 * caller's attempt has to have spent its reroll and moved to variant 1.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ date: string }> },
) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = Number(session.user.id)

  const { date } = await params
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: 'Bad date' }, { status: 400 })
  }
  // Tomorrow's puzzle may already be generated (the script takes `--ahead`);
  // that is no reason to let anyone see it early.
  if (date > new Date().toISOString().slice(0, 10)) {
    return NextResponse.json({ error: 'Not yet' }, { status: 403 })
  }

  const variant = new URL(req.url).searchParams.get('v') === '1' ? 1 : 0

  const puzzle = await prisma.dailyPuzzle.findUnique({
    where: { date },
    select: { id: true, atlasA: true, atlasB: true, generatedAt: true },
  })
  if (!puzzle?.generatedAt) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  if (variant === 1) {
    const attempt = await prisma.puzzleAttempt.findUnique({
      where: { userId_puzzleId: { userId, puzzleId: puzzle.id } },
      select: { variant: true },
    })
    if (attempt?.variant !== 1) {
      return NextResponse.json({ error: 'REROLL_NOT_SPENT' }, { status: 403 })
    }
  }

  const bytes = variant === 1 ? puzzle.atlasB : puzzle.atlasA
  if (!bytes) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      'Content-Type': 'image/webp',
      // A day's atlas never changes once generated, and it is per-account gated
      // — so cache hard, but privately. The query string is part of the key, so
      // A and B do not collide.
      'Cache-Control': 'private, max-age=86400, immutable',
    },
  })
}
