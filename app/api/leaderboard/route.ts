import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import {
  getLiveLeaderboard,
  getMonthLeaderboard,
  getSeasonLeaderboard,
  isLeaderboardSort,
  isMonthSort,
} from '@/app/(app)/leaderboard/leaderboardData'

export const dynamic = 'force-dynamic'

/**
 * GET /api/leaderboard?sort=level|totalScore|coins|gamesPlayed&page=&season=
 * GET /api/leaderboard?board=month&sort=points|games|average|wins&page=
 *
 * The client half of the ranking: every sort, page, month or season switch
 * after the first render. The first page of the default board is server-rendered
 * by app/(app)/leaderboard/page.tsx from the same queries (leaderboardData.ts),
 * so the two can never disagree about who is on the board. `season` is the id
 * of a finished one: without a `sort` it comes in its final order, by points.
 * Public; a signed-in caller also gets their own place and row, on every board.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const month = searchParams.get('board') === 'month'
  const seasonParam = searchParams.get('season')
  const past = seasonParam !== null && seasonParam !== '' && seasonParam !== 'current'
  const sort = searchParams.get('sort') ?? (month ? 'points' : past ? 'totalScore' : 'level')
  const page = Math.min(100_000, Math.max(1, parseInt(searchParams.get('page') ?? '1') || 1))

  try {
    const session = await auth()
    const parsedId = session?.user?.id ? parseInt(session.user.id) : NaN
    const callerId = Number.isNaN(parsedId) ? null : parsedId

    if (month) {
      if (!isMonthSort(sort)) return NextResponse.json({ error: 'Nie ma takiego sortowania' }, { status: 400 })
      return NextResponse.json(await getMonthLeaderboard({ sort, page, callerId }))
    }

    if (!isLeaderboardSort(sort)) return NextResponse.json({ error: 'Nie ma takiego sortowania' }, { status: 400 })

    if (past) {
      const seasonId = /^\d{1,9}$/.test(seasonParam) ? Number(seasonParam) : NaN
      if (Number.isNaN(seasonId)) return NextResponse.json({ error: 'Nie ma takiego sezonu' }, { status: 400 })

      const board = await getSeasonLeaderboard({ seasonId, page, callerId, sort })
      if (!board) return NextResponse.json({ error: 'Nie ma takiego sezonu' }, { status: 404 })
      return NextResponse.json(board)
    }

    return NextResponse.json(await getLiveLeaderboard({ sort, page, callerId }))
  } catch (err) {
    console.error('[leaderboard]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
