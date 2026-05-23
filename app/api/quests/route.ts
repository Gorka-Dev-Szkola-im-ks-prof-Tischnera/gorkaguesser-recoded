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

// How many quests are randomly drawn from each rotating pool per window.
const DAILY_COUNT = 3
const WEEKLY_COUNT = 6

function sample<T>(arr: T[], n: number): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.slice(0, n)
}

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = Number(session.user.id)

  const activeQuests = await prisma.quest.findMany({ where: { isActive: true } })
  const byType = {
    daily: activeQuests.filter((q) => q.type === 'daily'),
    weekly: activeQuests.filter((q) => q.type === 'weekly'),
    permanent: activeQuests.filter((q) => q.type === 'permanent'),
  }

  const dailyExpiresAt = getDailyExpiresAt()
  const weeklyExpiresAt = getWeeklyExpiresAt()

  // Ensure a UserQuest exists for every permanent quest (achievements never rotate).
  for (const quest of byType.permanent) {
    const existing = await prisma.userQuest.findFirst({ where: { userId, questId: quest.id, expiresAt: null } })
    if (!existing) await prisma.userQuest.create({ data: { userId, questId: quest.id, expiresAt: null } })
  }

  // For a rotating window: if the player has no quests assigned yet for this
  // exact window, draw a random subset from the active pool and assign them.
  async function ensureWindow(pool: typeof activeQuests, expiresAt: Date, count: number) {
    const assigned = await prisma.userQuest.count({ where: { userId, expiresAt } })
    if (assigned === 0 && pool.length > 0) {
      const picked = sample(pool, count)
      await prisma.userQuest.createMany({
        data: picked.map((q) => ({ userId, questId: q.id, expiresAt })),
        skipDuplicates: true,
      })
    }
  }
  await ensureWindow(byType.daily, dailyExpiresAt, DAILY_COUNT)
  await ensureWindow(byType.weekly, weeklyExpiresAt, WEEKLY_COUNT)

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
