import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import {
  CLAN_DAILY_CAP, CLAN_MIN_CONTRIBUTION, CLAN_SWITCH_COOLDOWN_DAYS, CLAN_TIER_POINTS,
  CLAN_SWITCH_GRACE_MS, clanSeasonTotals, currentClanSeason, switchOpensAt, tiersReached,
} from '@/lib/clans'
import { utcDayKey } from '@/lib/dayUtils'
import { currentSeason } from '@/lib/season'

export const dynamic = 'force-dynamic'

/** Every active class ranked by this season's points, plus the caller's own membership. */
export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)

  // `season` is the number class points are booked under; the page shows the
  // season's name from the Season table (seasonLabel), never the number.
  const [season, { label: seasonLabel }] = await Promise.all([currentClanSeason(), currentSeason()])
  const [clans, totals, memberCounts, membership, today] = await Promise.all([
    prisma.clan.findMany({ where: { isActive: true }, select: { id: true, slug: true, name: true, color: true, motto: true } }),
    clanSeasonTotals(season),
    prisma.clanMembership.groupBy({ by: ['clanId'], _count: { _all: true } }),
    prisma.clanMembership.findUnique({
      where: { userId },
      select: { clanId: true, joinedAt: true, clan: { select: { slug: true, name: true, color: true } } },
    }),
    prisma.clanDailyPoints.findUnique({ where: { userId_day: { userId, day: utcDayKey() } }, select: { points: true } }),
  ])
  const countBy = new Map(memberCounts.map((m) => [m.clanId, m._count._all]))

  const ranked = clans
    .map((c) => {
      const points = totals.get(c.id) ?? 0
      return { ...c, points, members: countBy.get(c.id) ?? 0, tier: tiersReached(points) }
    })
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'pl'))
    .map((c, i) => ({ ...c, rank: i + 1 }))

  let mine = null
  if (membership) {
    const contribution = await prisma.clanContribution.findUnique({
      where: { clanId_userId_season: { clanId: membership.clanId, userId, season } },
      select: { points: true },
    })
    mine = {
      clanId: membership.clanId,
      slug: membership.clan.slug,
      name: membership.clan.name,
      color: membership.clan.color,
      joinedAt: membership.joinedAt.toISOString(),
      switchOpensAt: switchOpensAt(membership.joinedAt).toISOString(),
      // Decided here so the page never has to read the clock while rendering.
      canSwitch:
        Date.now() - membership.joinedAt.getTime() < CLAN_SWITCH_GRACE_MS ||
        switchOpensAt(membership.joinedAt).getTime() <= Date.now(),
      myPoints: contribution?.points ?? 0,
      todayPoints: today?.points ?? 0,
    }
  }

  return NextResponse.json({
    season,
    seasonLabel,
    rules: {
      dailyCap: CLAN_DAILY_CAP,
      minContribution: CLAN_MIN_CONTRIBUTION,
      switchCooldownDays: CLAN_SWITCH_COOLDOWN_DAYS,
      tierPoints: CLAN_TIER_POINTS,
    },
    mine,
    clans: ranked,
  })
}
