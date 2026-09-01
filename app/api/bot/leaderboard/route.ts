import { NextResponse } from 'next/server'
import { requireBot } from '@/lib/botAuth'
import { allowBotRead } from '@/lib/botRateLimit'
import {
  BOARDS,
  GLOBAL_SORTS,
  loadBoard,
  type Board,
  type GlobalSort,
} from '@/lib/bot/leaderboards'

export const dynamic = 'force-dynamic'

/** Every ladder the bot can render, behind one endpoint. */
export async function GET(request: Request) {
  const denied = requireBot(request)
  if (denied) return denied
  if (!allowBotRead()) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 })

  const { searchParams } = new URL(request.url)
  const board = (searchParams.get('board') ?? 'global') as Board
  const sort = (searchParams.get('sort') ?? 'level') as GlobalSort
  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1') || 1)
  const limit = Math.min(25, Math.max(1, parseInt(searchParams.get('limit') ?? '10') || 10))

  if (!BOARDS.includes(board)) {
    return NextResponse.json({ error: 'INVALID_BOARD' }, { status: 400 })
  }
  if (board === 'global' && !GLOBAL_SORTS.includes(sort)) {
    return NextResponse.json({ error: 'INVALID_SORT' }, { status: 400 })
  }

  try {
    return NextResponse.json(await loadBoard({ board, sort, page, limit }))
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}
