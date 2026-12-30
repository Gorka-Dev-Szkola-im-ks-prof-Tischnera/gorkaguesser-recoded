import { prisma } from '@/lib/prisma'
import { utcDayKey, utcDayStart } from '@/lib/dayUtils'
import { SEASON_TRACK_LENGTH } from '@/lib/seasonPass'
import { REPORT_REASONS } from '../reasons'
import { coins, purse } from '../words'

const DAY = 86_400_000
const EVENTS = 8
/** How many days the chart has. */
const WEEK = 7

export interface OverviewEvent {
  id: string
  at: string
  text: string
}

export interface Overview {
  now: string
  players: { today: number; before: number }
  games: { today: number; before: number }
  accounts: { today: number; school: number }
  reports: number
  /** games finished on each of the last seven days, today last */
  week: { day: string; games: number }[]
  events: OverviewEvent[]
}

/** Today against yesterday up to the same hour: a morning would lose against a whole day every time. Days are UTC, as everywhere in the game. */
export async function loadOverview(): Promise<Overview> {
  const now = new Date()
  const today = utcDayStart(now)
  const yesterday = new Date(today.getTime() - DAY)
  const sameHour = new Date(now.getTime() - DAY)
  const weekAgo = new Date(today.getTime() - (WEEK - 1) * DAY)
  const finished = (from: Date, to: Date) => ({ status: 'completed', completedAt: { gte: from, lt: to } })
  const players = (from: Date, to: Date) => prisma.gameSession.findMany({ where: finished(from, to), distinct: ['userId'], select: { userId: true } })

  const [playersToday, playersBefore, gamesToday, gamesBefore, newAccounts, fromSchool, reports, days, events] = await Promise.all([
    players(today, now),
    players(yesterday, sameHour),
    prisma.gameSession.count({ where: finished(today, now) }),
    prisma.gameSession.count({ where: finished(yesterday, sameHour) }),
    prisma.user.count({ where: { createdAt: { gte: today } } }),
    prisma.user.count({ where: { createdAt: { gte: today }, gorkaApiLink: { isNot: null } } }),
    prisma.report.count({ where: { status: 'pending' } }),
    prisma.$queryRaw<{ day: string; games: number }[]>`
      SELECT TO_CHAR(DATE("completedAt"), 'YYYY-MM-DD') AS day, COUNT(*)::int AS games
      FROM "GameSession" WHERE status = 'completed' AND "completedAt" >= ${weekAgo} GROUP BY 1`,
    loadEvents(),
  ])
  const byDay = new Map(days.map((d) => [d.day, d.games]))

  return {
    now: now.toISOString(),
    players: { today: playersToday.length, before: playersBefore.length },
    games: { today: gamesToday, before: gamesBefore },
    accounts: { today: newAccounts, school: fromSchool },
    reports,
    week: Array.from({ length: WEEK }, (_, k) => {
      const day = utcDayKey(new Date(weekAgo.getTime() + k * DAY))
      return { day, games: byDay.get(day) ?? 0 }
    }),
    events,
  }
}

/** The newest things worth a look, from the tables that hold them: there is no journal to read. */
async function loadEvents(): Promise<OverviewEvent[]> {
  const newest = { orderBy: { createdAt: 'desc' }, take: EVENTS } as const
  const who = { select: { username: true } } as const
  const [orders, reports, redeemed, accounts, submissions, threads, passes] = await Promise.all([
    prisma.coinOrder.findMany({ ...newest, where: { source: 'shop', status: { not: 'cancelled' } }, select: { id: true, createdAt: true, status: true, serial: true, user: who } }),
    prisma.report.findMany({ ...newest, select: { id: true, createdAt: true, reason: true, reporter: who, reported: who } }),
    prisma.codeRedemption.findMany({ orderBy: { redeemedAt: 'desc' }, take: EVENTS, select: { id: true, redeemedAt: true, user: who, code: { select: { code: true, coins: true, gems: true } } } }),
    prisma.user.findMany({ ...newest, select: { id: true, createdAt: true, username: true, gorkaApiLink: { select: { id: true } } } }),
    prisma.panorama.findMany({ ...newest, where: { status: 'pending' }, select: { id: true, createdAt: true, name: true, uploadedBy: who } }),
    prisma.contactThread.findMany({ ...newest, select: { id: true, createdAt: true, subject: true, guestName: true, user: who } }),
    prisma.claimedReward.findMany({ where: { reward: { requiredLevel: SEASON_TRACK_LENGTH } }, orderBy: { claimedAt: 'desc' }, take: EVENTS, select: { id: true, claimedAt: true, user: who } }),
  ])
  const all: { id: string; at: Date; text: string }[] = [
    ...orders.map((x) => ({ id: `order${x.id}`, at: x.createdAt, text: `${x.user.username}: GorkaCoin ze sklepu, ${x.status === 'done' ? `wydany, numer ${x.serial}` : 'czeka na odbiór'}` })),
    ...reports.map((x) => ({ id: `report${x.id}`, at: x.createdAt, text: `${x.reporter.username} zgłasza ${x.reported.username}: ${(REPORT_REASONS[x.reason] ?? x.reason).toLowerCase()}` })),
    ...redeemed.map((x) => ({ id: `code${x.id}`, at: x.redeemedAt, text: `Kod ${x.code.code} użyty: ${x.user.username}, ${purse(x.code) || coins(0)}` })),
    ...accounts.map((x) => ({ id: `user${x.id}`, at: x.createdAt, text: `Nowe konto${x.gorkaApiLink ? ' przez Gorka API' : ''}: ${x.username}` })),
    ...submissions.map((x) => ({ id: `place${x.id}`, at: x.createdAt, text: `Nowa lokacja do sprawdzenia: ${x.name}${x.uploadedBy ? `, od ${x.uploadedBy.username}` : ''}` })),
    ...threads.map((x) => ({ id: `thread${x.id}`, at: x.createdAt, text: `Wiadomość od ${x.user?.username ?? x.guestName ?? 'gościa'}: ${x.subject}` })),
    ...passes.map((x) => ({ id: `pass${x.id}`, at: x.claimedAt, text: `${SEASON_TRACK_LENGTH}. poziom karnetu: ${x.user.username}` })),
  ]
  return all.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, EVENTS).map((x) => ({ ...x, at: x.at.toISOString() }))
}
