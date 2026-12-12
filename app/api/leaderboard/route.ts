import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import {
  getLiveLeaderboard,
  getSeasonLeaderboard,
  isLeaderboardSort,
} from '@/app/(app)/leaderboard/leaderboardData'

export const dynamic = 'force-dynamic'

/**
 * GET /api/leaderboard?sort=&page=&season=
 *
 * The client half of the ranking: every sort, page or season switch after the
 * first render. The first page of the default board is server-rendered by
 * app/(app)/leaderboard/page.tsx from the same queries (leaderboardData.ts),
 * so the two can never disagree about who is on the board.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const sort = searchParams.get('sort') ?? 'level'
  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1') || 1)
  const seasonParam = searchParams.get('season')

  if (!isLeaderboardSort(sort)) {
    return NextResponse.json({ error: 'Invalid sort' }, { status: 400 })
  }

  try {
    // ── Historical season view ────────────────────────────────────
    if (seasonParam && seasonParam !== 'current') {
      const seasonId = parseInt(seasonParam)
      if (isNaN(seasonId)) return NextResponse.json({ error: 'Invalid season' }, { status: 400 })

      const board = await getSeasonLeaderboard({ seasonId, page })
      if (!board) return NextResponse.json({ error: 'Season not found' }, { status: 404 })
      return NextResponse.json(board)
    }

    // ── Live leaderboard ──────────────────────────────────────────
    const session = await auth()
    const parsedId = session?.user?.id ? parseInt(session.user.id) : NaN
    const callerId = Number.isNaN(parsedId) ? null : parsedId

    return NextResponse.json(await getLiveLeaderboard({ sort, page, callerId }))
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
