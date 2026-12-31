import { EQUIPPED_SELECT } from '@/lib/equipCategory'
import { prisma } from '@/lib/prisma'
import { ensureQuestWindows, getDailyExpiresAt, getWeeklyExpiresAt } from '@/lib/questWindows'
import { currentSeason, nextSeasonAfter, readSeasonXp, seasonToJson } from '@/lib/season'
import { passProgress, seasonDaysLeft } from '@/lib/seasonPass'
import type { PassData, PassQuest, PassReward, QuestKind } from './types'

/** ShopItem as the art and the loot screens draw it. */
const ITEM = {
  id: true, name: true, description: true, icon: true, imageUrl: true, category: true, rarity: true, itemType: true, chestTierKey: true,
  frameEffect: true, titleEffect: true, pinEffect: true, nameEffect: true, stickerId: true,
} as const

/**
 * The battle pass and the quests of one player: the live season, how far they are, a reward for every level and what they have done today,
 * this week and ever. Claims go through /api/level-rewards and /api/quests/[id]/claim, which check everything again; after one the page
 * asks for this once more (router.refresh()).
 */
export async function loadPass(userId: number): Promise<PassData> {
  const now = new Date()
  const season = await currentSeason()
  const daily = getDailyExpiresAt(now)
  const weekly = getWeeklyExpiresAt(now)
  await ensureQuestWindows(userId, now)

  const [seasonXp, next, rows, taken, held, wears, quests] = await Promise.all([
    readSeasonXp(userId, season),
    nextSeasonAfter(season),
    prisma.levelReward.findMany({ where: { season: season.key, isActive: true }, orderBy: { requiredLevel: 'asc' }, include: { rewardItem: { select: ITEM } } }),
    prisma.claimedReward.findMany({ where: { userId, reward: { season: season.key } }, select: { rewardId: true } }),
    prisma.userInventory.findMany({ where: { userId, item: { levelRewards: { some: { season: season.key } } } }, select: { itemId: true, quantity: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: EQUIPPED_SELECT }),
    // The windows that are open now: a quest of yesterday keeps its row, but it is over.
    prisma.userQuest.findMany({ where: { userId, quest: { isActive: true }, OR: [{ expiresAt: null }, { expiresAt: daily }, { expiresAt: weekly }] }, include: { quest: true } }),
  ])

  const claimed = new Set(taken.map((c) => c.rewardId))
  const have = new Map(held.map((i) => [i.itemId, i.quantity]))
  const worn = new Set(Object.values(wears ?? {}))
  return {
    season: { ...seasonToJson(season), daysLeft: seasonDaysLeft(season.endsAt, now) },
    next: next && { label: next.label, startsAt: next.startsAt.toISOString() },
    pass: passProgress(seasonXp),
    rewards: rows.map((r): PassReward => ({
      id: r.id,
      level: r.requiredLevel,
      name: r.name,
      // The row only repeats the name of a thing; the thing itself has something to say.
      description: r.rewardItem?.description || r.description,
      type: r.rewardType === 'coins' || r.rewardType === 'gems' ? r.rewardType : 'item',
      value: r.rewardValue,
      item: r.rewardItem,
      have: r.rewardItem ? have.get(r.rewardItem.id) ?? 0 : 0,
      worn: r.rewardItem ? worn.has(r.rewardItem.id) : false,
      claimed: claimed.has(r.id),
    })),
    quests: quests.map(({ quest: q, ...u }): PassQuest => ({
      id: u.id,
      title: q.title,
      description: q.description,
      kind: q.type as QuestKind,
      difficulty: q.difficulty as PassQuest['difficulty'],
      progress: Math.min(u.progress, q.requirementValue),
      goal: q.requirementValue,
      completed: u.completed,
      claimed: u.claimedAt !== null,
      xp: q.rewardXp,
      coins: q.rewardCoins,
      gems: q.rewardGems,
    })),
    dailyResetsAt: daily.toISOString(),
    weeklyResetsAt: weekly.toISOString(),
    now: now.getTime(),
  }
}
