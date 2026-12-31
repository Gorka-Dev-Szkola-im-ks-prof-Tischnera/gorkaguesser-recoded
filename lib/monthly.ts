import { prisma } from '@/lib/prisma'
import type { MonthInfo } from '@/lib/apiTypes'
import { createPrizeOrder, type PrizeResult } from '@/lib/gorkaCoin'
import { BOARD_ORDER, onBoard } from '@/lib/periodStats'
import { seasonDaysLeft } from '@/lib/seasonPass'

/**
 * The best of the month.
 *
 * The month's board starts from zero on the first (UTC, like every day in the
 * game) and needs nobody for that. What has to be written down is who won:
 * `closeFinishedMonths` stores the first place of every month that is over,
 * once, and gives them a GorkaCoin while the prize for it is switched on. The
 * month's board and the timer in server.ts call it, whoever is first.
 *
 * No 'server-only' import: server.ts loads this in plain Node.
 */

const MONTHS_PL = [
  'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec',
  'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień',
] as const

/** "Grudzień" for "2026-12". */
export function monthName(key: string): string {
  return MONTHS_PL[Number(key.slice(5, 7)) - 1] ?? key
}

/** "2026-12", `offset` months away from the one `now` is in. */
function monthKey(now: Date, offset = 0): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1)).toISOString().slice(0, 7)
}

/** A game that ended just before midnight may still be on its way into the numbers. */
const SETTLE_MS = 60_000

/** The newest month this process knows to be closed, with all before it, so most calls end without a query. */
let closedThrough = ''

/**
 * Stores the winner of every finished month that has none yet, from the first
 * month anybody played in. Returns how many it closed. Safe to call from
 * anywhere at any time: `MonthlyResult.month` is the key, so a month closes once.
 */
export async function closeFinishedMonths(now: Date = new Date()): Promise<number> {
  const last = monthKey(new Date(now.getTime() - SETTLE_MS), -1)
  if (closedThrough >= last) return 0

  const open = await prisma.$queryRaw<{ month: string }[]>`
    SELECT to_char(m, 'YYYY-MM') AS month
      FROM (SELECT MIN(period) AS period FROM "PlayerPeriodStat" WHERE period LIKE 'month:%') since,
           generate_series(to_date(substr(since.period, 7), 'YYYY-MM')::timestamp, to_date(${last}, 'YYYY-MM')::timestamp, '1 month') m
     WHERE NOT EXISTS (SELECT 1 FROM "MonthlyResult" r WHERE r.month = to_char(m, 'YYYY-MM'))
     ORDER BY month`
  let closed = 0
  for (const { month } of open) if (await closeMonth(month)) closed++
  closedThrough = last
  return closed
}

interface Winner {
  id: number
  username: string
  displayName: string
  points: number
  games: number
}

/** The result, the coin and the message to the winner, all or nothing. False when somebody else has closed this month. */
async function closeMonth(month: string): Promise<boolean> {
  try {
    await prisma.$transaction(async (tx) => {
      const [winner] = await tx.$queryRaw<Winner[]>`
        SELECT u.id, u.username, u."displayName", p.points, p.games
          FROM "PlayerPeriodStat" p JOIN "User" u ON u.id = p."userId"
         WHERE ${onBoard(`month:${month}`)}
         ORDER BY ${BOARD_ORDER}
         LIMIT 1`
      // The key goes in first: whoever comes second waits for it and then fails, before any coin moves.
      await tx.monthlyResult.create({
        data: winner
          ? { month, userId: winner.id, username: winner.username, displayName: winner.displayName, points: winner.points, games: winner.games }
          : { month },
      })
      if (!winner) return

      const coins = await tx.coinSettings.findUnique({ where: { id: 1 }, select: { autoRanking: true } })
      const prize = coins?.autoRanking
        ? await createPrizeOrder(tx, { userId: winner.id, source: 'ranking', note: month, closedBy: null })
        : null
      if (prize?.ok) await tx.monthlyResult.update({ where: { month }, data: { coinOrderId: prize.orderId } })
      await tx.notification.create({ data: { userId: winner.id, ...winnerMessage(month, winner.points, prize) } })
    })
    return true
  } catch (err) {
    if ((err as { code?: string } | null)?.code === 'P2002') return false
    throw err
  }
}

function winnerMessage(month: string, points: number, prize: PrizeResult | null) {
  const type = 'month_won'
  const title = `Wygrywasz ${monthName(month).toLowerCase()}!`
  const won = `Pierwsze miejsce miesiąca, ${points.toLocaleString('pl-PL', { useGrouping: 'always' })} pkt.`
  if (prize?.ok) {
    return {
      type, title, link: '/shop?moneta=1',
      body: `${won} Dostajesz za to GorkaCoina! Sprawdź swój kontakt, żebyśmy umówili odbiór w szkole.`,
    }
  }
  const coin = prize?.why === 'has_one' ? ' GorkaCoina już masz, więc ten czeka na kogoś innego.' : ''
  return { type, title, link: '/leaderboard?okres=miesiac', body: `${won}${coin} Nowy miesiąc liczy się już od zera.` }
}

/** The running month as the ranking shows it, with who won the last one. */
export async function monthInfo(now: Date = new Date()): Promise<MonthInfo> {
  const key = monthKey(now)
  const endsAt = new Date(`${monthKey(now, 1)}-01T00:00:00.000Z`)
  const [coins, last] = await Promise.all([
    prisma.coinSettings.findUnique({ where: { id: 1 }, select: { autoRanking: true, rankLeft: true } }),
    winnerOf(monthKey(now, -1)),
  ])
  return {
    key,
    name: monthName(key),
    year: now.getUTCFullYear(),
    endsAt: endsAt.toISOString(),
    daysLeft: seasonDaysLeft(endsAt, now) ?? 0,
    prize: coins !== null && coins.autoRanking && coins.rankLeft > 0,
    last,
  }
}

/** Who won a month, under the name they have today. Null when nobody did, and for somebody banned since. */
async function winnerOf(month: string): Promise<MonthInfo['last']> {
  const result = await prisma.monthlyResult.findUnique({ where: { month } })
  if (!result || result.userId === null) return null
  // The result outlives the account: then the name it was won under stays.
  const user = await prisma.user.findUnique({
    where: { id: result.userId },
    select: { username: true, displayName: true, avatarUrl: true, isBanned: true },
  })
  if (user?.isBanned) return null
  const { username, displayName } = user ?? result
  return {
    month,
    name: monthName(month),
    username,
    displayName: displayName || username,
    avatarUrl: user?.avatarUrl ?? null,
    points: result.points,
  }
}
