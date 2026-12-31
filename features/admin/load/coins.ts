import type { AdminCoins } from '@/lib/apiTypes'
import { adminCoins } from '@/lib/gorkaCoin'
import { monthInfo } from '@/lib/monthly'
import { monthPeriod, periodBoard } from '@/lib/periodStats'

export interface CoinsData {
  now: string
  coins: AdminCoins
  month: { daysLeft: number; leader: { username: string; points: number } | null }
}

export async function loadCoins(): Promise<CoinsData> {
  const now = new Date()
  const [coins, month, board] = await Promise.all([
    adminCoins(),
    monthInfo(now),
    periodBoard(monthPeriod(now), { sort: 'points', page: 1, pageSize: 1, callerId: null }),
  ])
  const first = board.rows[0]
  return { now: now.toISOString(), coins, month: { daysLeft: month.daysLeft, leader: first ? { username: first.username, points: first.points } : null } }
}
