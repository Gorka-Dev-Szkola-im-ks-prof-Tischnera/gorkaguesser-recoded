import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { ensureQuestWindows, getDailyExpiresAt, getWeeklyExpiresAt } from '@/lib/questWindows'

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = Number(session.user.id)

  const dailyExpiresAt = getDailyExpiresAt()
  const weeklyExpiresAt = getWeeklyExpiresAt()

  // Same materialization the game-finish route runs, so opening this page and
  // finishing a game can no longer disagree about which quests you have.
  await ensureQuestWindows(userId)

  // Gather everything currently assigned to the player for the active windows.
  const userQuests = await prisma.userQuest.findMany({
    where: {
      userId,
      OR: [{ expiresAt: null }, { expiresAt: dailyExpiresAt }, { expiresAt: weeklyExpiresAt }],
    },
    include: { quest: true },
  })

  const results = userQuests
    .filter((uq) => uq.quest.isActive)
    .map((uq) => ({
      id: uq.id,
      questId: uq.questId,
      title: uq.quest.title,
      description: uq.quest.description,
      type: uq.quest.type,
      difficulty: uq.quest.difficulty,
      requirementType: uq.quest.requirementType,
      requirementValue: uq.quest.requirementValue,
      progress: uq.progress,
      completed: uq.completed,
      claimed: uq.claimedAt !== null,
      rewardXp: uq.quest.rewardXp,
      rewardCoins: uq.quest.rewardCoins,
      rewardGems: uq.quest.rewardGems,
      expiresAt: uq.expiresAt?.toISOString() ?? null,
    }))

  return NextResponse.json({
    quests: results,
    dailyResetsAt: dailyExpiresAt.toISOString(),
    weeklyResetsAt: weeklyExpiresAt.toISOString(),
  })
}
