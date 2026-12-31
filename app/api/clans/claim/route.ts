import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { planGrant } from '@/lib/grants'
import { currentSeason as currentPassSeason } from '@/lib/season'
import { CLAN_MIN_CONTRIBUTION, currentClanSeason } from '@/lib/clans'

const schema = z.object({ rewardId: z.int32().positive() })

/**
 * Claim one unlocked tier of your class pass, once per season.
 *
 * You must still be in the class and have given it at least
 * CLAN_MIN_CONTRIBUTION points this season. The unique
 * (userId, rewardId, season) index is the double-claim guard: a second
 * concurrent claim loses the insert and the whole transaction rolls back.
 */
export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)

  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

  const season = await currentClanSeason()
  const [user, reward, membership] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { isBanned: true } }),
    prisma.clanReward.findUnique({
      where: { id: parsed.data.rewardId },
      select: {
        id: true, clanId: true, pointsNeeded: true, name: true, rewardType: true, rewardValue: true, rewardItemId: true,
        rewardItem: { select: { category: true, itemType: true } },
      },
    }),
    prisma.clanMembership.findUnique({ where: { userId }, select: { clanId: true } }),
  ])
  if (!user || user.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })
  if (!reward) return NextResponse.json({ error: 'Nie ma takiej nagrody' }, { status: 404 })
  if (membership?.clanId !== reward.clanId) return NextResponse.json({ error: 'To nie jest Twoja klasa' }, { status: 403 })

  const [total, mine] = await Promise.all([
    prisma.clanContribution.aggregate({ where: { clanId: reward.clanId, season }, _sum: { points: true } }),
    prisma.clanContribution.findUnique({
      where: { clanId_userId_season: { clanId: reward.clanId, userId, season } },
      select: { points: true },
    }),
  ])
  if ((total._sum.points ?? 0) < reward.pointsNeeded) {
    return NextResponse.json({ error: 'Klasa jeszcze nie odblokowała tej nagrody' }, { status: 403 })
  }
  if ((mine?.points ?? 0) < CLAN_MIN_CONTRIBUTION) {
    return NextResponse.json(
      { error: `Najpierw daj klasie ${CLAN_MIN_CONTRIBUTION} pkt w tym sezonie.` },
      { status: 403 },
    )
  }

  const claim = prisma.clanRewardClaim.create({ data: { userId, rewardId: reward.id, season } })

  try {
    if (reward.rewardType === 'item' && reward.rewardItemId) {
      const stacks = reward.rewardItem?.category === 'boost' || reward.rewardItem?.itemType === 'consumable'
      await prisma.$transaction([
        claim,
        // Same stacking rule as the level pass: consumables add up, cosmetics are owned once.
        prisma.userInventory.upsert({
          where: { userId_itemId: { userId, itemId: reward.rewardItemId } },
          create: { userId, itemId: reward.rewardItemId },
          update: stacks ? { quantity: { increment: 1 } } : {},
        }),
      ])
    } else {
      const grant = planGrant(userId, {
        coins: reward.rewardType === 'coins' ? reward.rewardValue : 0,
        gems: reward.rewardType === 'gems' ? reward.rewardValue : 0,
        xp: reward.rewardType === 'xp' ? reward.rewardValue : 0,
      }, await currentPassSeason())
      await prisma.$transaction([claim, grant.op])
    }
  } catch (err) {
    if ((err as { code?: string } | null)?.code === 'P2002') {
      return NextResponse.json({ error: 'Nagroda już odebrana' }, { status: 409 })
    }
    console.error('[class reward]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }

  return NextResponse.json({ ok: true, reward: { name: reward.name, type: reward.rewardType, value: reward.rewardValue } })
}
