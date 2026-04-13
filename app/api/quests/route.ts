import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

function getDailyExpiresAt(): Date {
  const d = new Date()
  d.setUTCHours(24, 0, 0, 0)
  return d
}

function getWeeklyExpiresAt(): Date {
  const d = new Date()
  const day = d.getUTCDay() // 0=Sun, 1=Mon...
  const daysUntilMonday = day === 0 ? 1 : 8 - day
  d.setUTCDate(d.getUTCDate() + daysUntilMonday)
  d.setUTCHours(0, 0, 0, 0)
  return d
}

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = Number(session.user.id)

  const activeQuests = await prisma.quest.findMany({ where: { isActive: true } })

  const dailyExpiresAt = getDailyExpiresAt()
  const weeklyExpiresAt = getWeeklyExpiresAt()

  const results = []
  for (const quest of activeQuests) {
    const expiresAt = quest.type === 'daily' ? dailyExpiresAt
      : quest.type === 'weekly' ? weeklyExpiresAt
      : null

    // Build the unique key condition
    const whereUnique = expiresAt
      ? { userId_questId_expiresAt: { userId, questId: quest.id, expiresAt } }
      : { userId_questId_expiresAt: { userId, questId: quest.id, expiresAt: null as unknown as Date } }

    let userQuest = await prisma.userQuest.findUnique({ where: whereUnique as never })

    if (!userQuest) {
      // For permanent quests, check if already exists with null expiresAt
      if (quest.type === 'permanent') {
        userQuest = await prisma.userQuest.findFirst({
          where: { userId, questId: quest.id, expiresAt: null },
        })
      }
      if (!userQuest) {
        userQuest = await prisma.userQuest.create({
          data: { userId, questId: quest.id, expiresAt },
        })
      }
    }

    results.push({
      id: userQuest.id,
      questId: quest.id,
      title: quest.title,
      description: quest.description,
      type: quest.type,
      difficulty: quest.difficulty,
      requirementType: quest.requirementType,
      requirementValue: quest.requirementValue,
      progress: userQuest.progress,
      completed: userQuest.completed,
      claimed: userQuest.claimedAt !== null,
      rewardXp: quest.rewardXp,
      rewardCoins: quest.rewardCoins,
      rewardGems: quest.rewardGems,
      expiresAt: userQuest.expiresAt?.toISOString() ?? null,
    })
  }

  return NextResponse.json({
    quests: results,
    dailyResetsAt: dailyExpiresAt.toISOString(),
    weeklyResetsAt: weeklyExpiresAt.toISOString(),
  })
}
