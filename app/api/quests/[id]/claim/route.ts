import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { handleLevelUp } from '@/lib/levelUtils'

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

  await prisma.$transaction([
    prisma.userQuest.update({
      where: { id: userQuestId },
      data: { claimedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: userId },
      data: {
        level: newLevel,
        experience: newXP,
        coins: { increment: quest.rewardCoins },
        gems: { increment: quest.rewardGems },
      },
    }),
  ])

  return NextResponse.json({
    xpEarned: quest.rewardXp,
    coinsEarned: quest.rewardCoins,
    gemsEarned: quest.rewardGems,
    levelsGained,
    newLevel,
  })
}
