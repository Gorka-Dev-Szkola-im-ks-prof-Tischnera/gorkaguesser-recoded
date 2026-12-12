import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { handleLevelUp } from '@/lib/levelUtils'
import { planStreakTouch } from '@/lib/streak'
import { utcDayKey } from '@/lib/dayUtils'
import { currentSeason, seasonXpSyncOps } from '@/lib/season'

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = Number(session.user.id)
  const userQuestId = Number((await params).id)

  const userQuest = await prisma.userQuest.findUnique({
    where: { id: userQuestId },
    include: { quest: true },
  })

  if (!userQuest || userQuest.userId !== userId)
    return NextResponse.json({ error: 'Nie znaleziono zadania' }, { status: 404 })
  if (!userQuest.completed)
    return NextResponse.json({ error: 'Zadanie nie zostało ukończone' }, { status: 400 })
  if (userQuest.claimedAt)
    return NextResponse.json({ error: 'Nagroda już odebrana' }, { status: 400 })

  const { quest } = userQuest
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })

  const { newLevel, newXP, levelsGained } = handleLevelUp(user.level, user.experience, quest.rewardXp)

  // Claiming a quest counts as activity for the daily streak.
  const now = new Date()
  const streakPlan = planStreakTouch(user, now)
  // Quest XP is battle-pass points too (lib/season.ts).
  const passSeason = await currentSeason()

  try {
    await prisma.$transaction([
      // claimedAt: null in where ensures atomicity — a concurrent request that already
      // set claimedAt will cause Prisma to throw P2025 (RecordNotFound) here.
      prisma.userQuest.update({
        where: { id: userQuestId, claimedAt: null },
        data: { claimedAt: new Date() },
      }),
      ...seasonXpSyncOps(userId, passSeason),
      prisma.user.update({
        where: { id: userId },
        data: {
          level: newLevel,
          experience: newXP,
          seasonXp: { increment: quest.rewardXp },
          coins: { increment: quest.rewardCoins },
          gems: { increment: quest.rewardGems },
          dailyStreak: streakPlan.streak,
          streakLastDay: utcDayKey(now),
          streakBest: Math.max(user.streakBest, streakPlan.streak),
        },
      }),
      prisma.streakDay.createMany({
        data: [{ userId, day: utcDayKey(now), source: 'quest_claim' }],
        skipDuplicates: true,
      }),
    ])
  } catch (err) {
    if (err instanceof Error && (err as { code?: string }).code === 'P2025') {
      return NextResponse.json({ error: 'Nagroda już odebrana' }, { status: 409 })
    }
    console.error('[quest claim]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }

  return NextResponse.json({
    xpEarned: quest.rewardXp,
    coinsEarned: quest.rewardCoins,
    gemsEarned: quest.rewardGems,
    levelsGained,
    newLevel,
  })
}
