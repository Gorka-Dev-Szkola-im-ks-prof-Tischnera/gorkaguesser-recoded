import { prisma } from '@/lib/prisma'
import { periodBoard, seasonPeriod } from '@/lib/periodStats'
import { currentSeason, nextSeasonAfter } from '@/lib/season'
import { passProgress, SEASON_TRACK_LENGTH, seasonDaysLeft, seasonLabel } from '@/lib/seasonPass'

const WEEK_MS = 7 * 86_400_000

export interface SeasonData {
  now: string
  name: string
  label: string
  /** null when nobody has set the day it ends */
  daysLeft: number | null
  /** SEASON_PREVIEW on a test server shows another season than the one that runs */
  preview: boolean
  /** the one that starts by itself after it */
  next: { label: string; startsAt: string } | null
  players: { all: number; week: number }
  pass: { average: number; full: number; top: number }
}

export async function loadSeason(): Promise<SeasonData> {
  const now = new Date()
  const season = await currentSeason()
  const period = seasonPeriod(season.key)
  const [next, board, week, points] = await Promise.all([
    nextSeasonAfter(season),
    periodBoard(period, { sort: 'points', page: 1, pageSize: 1, callerId: null }),
    prisma.playerPeriodStat.count({ where: { period, games: { gt: 0 }, updatedAt: { gte: new Date(now.getTime() - WEEK_MS) }, user: { isBanned: false } } }),
    // A null key is an account from this season, once it has been rolled (lib/season.ts effectiveSeasonXp).
    prisma.user.findMany({ where: { isBanned: false, seasonXp: { gt: 0 }, OR: [{ seasonKey: season.key }, ...(season.unrolled ? [] : [{ seasonKey: null }])] }, select: { seasonXp: true } }),
  ])
  const levels = points.map((p) => passProgress(p.seasonXp).level)
  return {
    now: now.toISOString(),
    name: season.name || seasonLabel(season.name),
    label: season.label,
    daysLeft: seasonDaysLeft(season.endsAt, now),
    preview: season.preview,
    next: next && { label: next.label, startsAt: next.startsAt.toISOString() },
    players: { all: board.total, week },
    pass: {
      average: levels.length ? Math.round(levels.reduce((sum, level) => sum + level, 0) / levels.length) : 0,
      full: levels.filter((level) => level >= SEASON_TRACK_LENGTH).length,
      top: SEASON_TRACK_LENGTH,
    },
  }
}
