import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { loadCosmetics, NO_COSMETICS } from '@/lib/cosmetics'
import { CLAN_MIN_CONTRIBUTION, CLAN_TIER_POINTS, currentClanSeason, tiersReached } from '@/lib/clans'
import { currentSeason } from '@/lib/season'

export const dynamic = 'force-dynamic'

/** One class: its pass for this season, its top contributors, and where the caller stands. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)
  const { slug } = await params

  const clan = await prisma.clan.findUnique({
    where: { slug },
    select: { id: true, slug: true, name: true, color: true, motto: true, isActive: true },
  })
  if (!clan) return NextResponse.json({ error: 'Nie ma takiej klasy' }, { status: 404 })

  // `season` is the number class points are booked under; the page shows the
  // season's name from the Season table (seasonLabel), never the number.
  const [season, { label: seasonLabel }] = await Promise.all([currentClanSeason(), currentSeason()])
  const [total, rewards, claims, top, memberCount, membership] = await Promise.all([
    prisma.clanContribution.aggregate({ where: { clanId: clan.id, season }, _sum: { points: true } }),
    prisma.clanReward.findMany({
      where: { clanId: clan.id },
      orderBy: { tier: 'asc' },
      select: {
        id: true, tier: true, pointsNeeded: true, name: true, icon: true, rewardType: true, rewardValue: true,
        rewardItem: { select: { name: true, category: true, titleEffect: true, chestTierKey: true, boostKind: true } },
      },
    }),
    prisma.clanRewardClaim.findMany({
      where: { userId, season, reward: { clanId: clan.id } },
      select: { rewardId: true },
    }),
    prisma.clanContribution.findMany({
      where: { clanId: clan.id, season, points: { gt: 0 } },
      orderBy: { points: 'desc' },
      take: 30,
      select: {
        points: true,
        user: { select: { id: true, username: true, displayName: true, avatarUrl: true, clanMembership: { select: { clanId: true } } } },
      },
    }),
    prisma.clanMembership.count({ where: { clanId: clan.id } }),
    prisma.clanMembership.findUnique({ where: { userId }, select: { clanId: true } }),
  ])

  const seasonTotal = total._sum.points ?? 0
  const isMember = membership?.clanId === clan.id
  const mine = isMember
    ? await prisma.clanContribution.findUnique({
        where: { clanId_userId_season: { clanId: clan.id, userId, season } },
        select: { points: true },
      })
    : null
  const myPoints = mine?.points ?? 0
  const eligible = isMember && myPoints >= CLAN_MIN_CONTRIBUTION
  const claimed = new Set(claims.map((c) => c.rewardId))
  // Frame, nickname style, font and tag for the contributors' chips.
  const looks = await loadCosmetics(top.map((t) => t.user.id))

  return NextResponse.json({
    season,
    seasonLabel,
    clan,
    total: seasonTotal,
    tier: tiersReached(seasonTotal),
    maxPoints: CLAN_TIER_POINTS[CLAN_TIER_POINTS.length - 1],
    memberCount,
    me: { isMember, myPoints, eligible, minContribution: CLAN_MIN_CONTRIBUTION },
    rewards: rewards.map((r) => {
      const unlocked = seasonTotal >= r.pointsNeeded
      return {
        id: r.id,
        tier: r.tier,
        pointsNeeded: r.pointsNeeded,
        name: r.name,
        icon: r.icon,
        rewardType: r.rewardType,
        rewardValue: r.rewardValue,
        itemCategory: r.rewardItem?.category ?? null,
        titleEffect: r.rewardItem?.titleEffect ?? null,
        isChest: Boolean(r.rewardItem?.chestTierKey),
        unlocked,
        claimed: claimed.has(r.id),
        claimable: unlocked && eligible && !claimed.has(r.id),
      }
    }),
    top: top.map((t, i) => ({
      cosmetics: looks.get(t.user.id) ?? NO_COSMETICS,
      rank: i + 1,
      points: t.points,
      id: t.user.id,
      username: t.user.username,
      displayName: t.user.displayName,
      avatarUrl: t.user.avatarUrl,
      stillMember: t.user.clanMembership?.clanId === clan.id,
      isMe: t.user.id === userId,
    })),
  })
}
