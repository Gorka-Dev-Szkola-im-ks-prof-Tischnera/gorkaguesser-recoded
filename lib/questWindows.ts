import { prisma } from '@/lib/prisma'
import { mulberry32 } from '@/lib/rng'

/**
 * Quest window materialization.
 *
 * A player's daily/weekly quests are drawn once per window and stored as
 * `UserQuest` rows. This used to live only inside `GET /api/quests`, which meant
 * a player who never opened the season-pass page had **no `UserQuest` rows at
 * all** — and `buildQuestProgressUpdates` reads exactly those rows, so their
 * solo games earned no quest progress whatsoever. Pulling it out lets the game
 * finish route materialize the windows before it records progress.
 */

/** End of the current UTC day. */
export function getDailyExpiresAt(now: Date = new Date()): Date {
  const d = new Date(now)
  d.setUTCHours(24, 0, 0, 0)
  return d
}

/** Next UTC Monday 00:00. */
export function getWeeklyExpiresAt(now: Date = new Date()): Date {
  const d = new Date(now)
  const day = d.getUTCDay() // 0=Sun, 1=Mon...
  const daysUntilMonday = day === 0 ? 1 : 8 - day
  d.setUTCDate(d.getUTCDate() + daysUntilMonday)
  d.setUTCHours(0, 0, 0, 0)
  return d
}

/** How many quests are drawn from each rotating pool per window. */
export const DAILY_COUNT = 3
export const WEEKLY_COUNT = 6

/**
 * Deterministic sample, seeded by the player and the window.
 *
 * Determinism is not cosmetic here. `ensureQuestWindows` is now reachable from
 * two places at once (finishing a game and opening the quests page), and the
 * "has this window been filled yet" check is a read followed by a write. Two
 * concurrent callers can both see zero. With a random draw they would insert
 * two *different* sets and the player would end up with more quests than the
 * window allows; seeding by (userId, window) makes both callers pick the same
 * set, so `skipDuplicates` collapses the race into a no-op.
 */
export function sampleForWindow<T extends { id: number }>(
  pool: T[],
  count: number,
  userId: number,
  windowKey: number,
): T[] {
  const rnd = mulberry32((userId * 2654435761 + windowKey) >>> 0)
  const a = [...pool].sort((x, y) => x.id - y.id) // stable base order
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.slice(0, count)
}

/**
 * Make sure the player has quest rows for every permanent quest and for the
 * current daily and weekly windows. Safe to call on every game finish: once the
 * windows exist it is a couple of counts and nothing else.
 */
export async function ensureQuestWindows(userId: number, now: Date = new Date()): Promise<void> {
  const activeQuests = await prisma.quest.findMany({ where: { isActive: true } })
  if (activeQuests.length === 0) return

  const daily = activeQuests.filter((q) => q.type === 'daily')
  const weekly = activeQuests.filter((q) => q.type === 'weekly')
  const permanent = activeQuests.filter((q) => q.type === 'permanent')

  const dailyExpiresAt = getDailyExpiresAt(now)
  const weeklyExpiresAt = getWeeklyExpiresAt(now)

  // Achievements never rotate: one row each, forever. The unique key does not count rows without an end as
  // equal, so the first requests of a new account take turns on the player's row.
  if (permanent.length > 0) {
    const existing = await prisma.userQuest.findMany({
      where: { userId, expiresAt: null },
      select: { questId: true },
    })
    const have = new Set(existing.map((e) => e.questId))
    if (permanent.some((q) => !have.has(q.id))) {
      await prisma.$transaction([
        prisma.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`,
        prisma.$executeRaw`
          INSERT INTO "UserQuest" ("userId", "questId")
          SELECT ${userId}, q.id FROM "Quest" q
           WHERE q."isActive" AND q.type = 'permanent' AND NOT EXISTS (
             SELECT 1 FROM "UserQuest" mine
              WHERE mine."userId" = ${userId} AND mine."questId" = q.id AND mine."expiresAt" IS NULL
           )`,
      ])
    }
  }

  async function ensureWindow(pool: typeof activeQuests, expiresAt: Date, count: number) {
    if (pool.length === 0) return
    const assigned = await prisma.userQuest.count({ where: { userId, expiresAt } })
    if (assigned > 0) return
    const picked = sampleForWindow(pool, count, userId, expiresAt.getTime())
    await prisma.userQuest.createMany({
      data: picked.map((q) => ({ userId, questId: q.id, expiresAt })),
      skipDuplicates: true,
    })
  }

  await ensureWindow(daily, dailyExpiresAt, DAILY_COUNT)
  await ensureWindow(weekly, weeklyExpiresAt, WEEKLY_COUNT)
}
