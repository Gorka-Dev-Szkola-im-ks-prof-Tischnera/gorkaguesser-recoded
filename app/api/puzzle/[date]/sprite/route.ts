import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

/**
 * The scrambled tile sheet for one day.
 *
 * Served from the database rather than a static file: the generator writes the
 * bytes into `DailyPuzzle.imageBytes`, which survives a redeploy that wipes the
 * filesystem and keeps `sharp` off every request path.
 *
 * The sheet is already scrambled, so the permutation — the answer to the
 * assembly — never leaves the server. Anyone who fetches this gets exactly what
 * the board shows.
 *
 * Auth-gated, because a puzzle is a daily challenge and pre-fetching tomorrow's
 * would defeat it. Future dates are refused outright.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ date: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { date } = await params
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: 'Bad date' }, { status: 400 })
  }
  // Tomorrow's puzzle may already be generated (the script takes `--ahead`);
  // that is no reason to let anyone see it early.
  if (date > new Date().toISOString().slice(0, 10)) {
    return NextResponse.json({ error: 'Not yet' }, { status: 403 })
  }

  const puzzle = await prisma.dailyPuzzle.findUnique({
    where: { date },
    select: { imageBytes: true, generatedAt: true },
  })
  if (!puzzle?.imageBytes || !puzzle.generatedAt) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  return new NextResponse(new Uint8Array(puzzle.imageBytes), {
    headers: {
      'Content-Type': 'image/jpeg',
      // A day's sheet never changes once generated, and it is per-account
      // gated — so cache hard, but privately.
      'Cache-Control': 'private, max-age=86400, immutable',
    },
  })
}
