import { Prisma } from '@/lib/generated/prisma/client'
import { prisma } from '@/lib/prisma'

export interface QuestEvent {
  /** Total score of the just-finished game session. */
  sessionScore: number
  /** Player level after this game (for reach_level quests). */
  newLevel: number
  xpEarned: number
  coinsEarned: number
  gemsEarned: number
  /** Whether this game was a Versus match. */
  isVersus: boolean
  /** Whether the player won (solo: scored > 0; versus: finished 1st). */
  won: boolean
  /** Number of active modifiers during the game. */
  modifierCount: number
}

/** Goes on from what the row holds when it is written: two games that end together both count, and a finished quest stays finished. */
const advance = (id: number, progress: Prisma.Sql, target: number, now: Date) => prisma.$executeRaw`
  UPDATE "UserQuest" SET
    progress = ${progress},
    completed = completed OR ${progress} >= ${target},
    "completedAt" = COALESCE("completedAt", CASE WHEN ${progress} >= ${target} THEN ${now}::timestamp END)
  WHERE id = ${id}`

/**
 * Builds the list of UserQuest update operations for one finished game.
 * Returns un-awaited Prisma promises meant to be spread into a `$transaction`.
 */
export async function buildQuestProgressUpdates(userId: number, event: QuestEvent, now: Date) {
  const activeQuests = await prisma.userQuest.findMany({
    where: {
      userId,
      completed: false,
      claimedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    include: { quest: true },
  })

  return activeQuests.flatMap((uq): Prisma.PrismaPromise<unknown>[] => {
    const q = uq.quest
    const target = q.requirementValue

    // Quests that set progress directly rather than incrementing.
    if (q.requirementType === 'reach_level') {
      const done = event.newLevel >= target
      return [prisma.userQuest.update({
        where: { id: uq.id },
        data: done ? { progress: event.newLevel, completed: true, completedAt: now } : { progress: event.newLevel },
      })]
    }
    if (q.requirementType === 'score_session') {
      return [advance(uq.id, Prisma.sql`GREATEST(progress, ${event.sessionScore}::int)`, target, now)]
    }

    // Incrementing quests.
    const increment =
      q.requirementType === 'play_games'         ? 1 :
      q.requirementType === 'score_total'         ? event.sessionScore :
      q.requirementType === 'win_games'           ? (event.won ? 1 : 0) :
      q.requirementType === 'earn_xp'             ? event.xpEarned :
      q.requirementType === 'earn_coins'          ? event.coinsEarned :
      q.requirementType === 'earn_gems'           ? event.gemsEarned :
      q.requirementType === 'play_versus'         ? (event.isVersus ? 1 : 0) :
      q.requirementType === 'win_versus'          ? (event.isVersus && event.won ? 1 : 0) :
      q.requirementType === 'play_with_modifier'  ? (event.modifierCount > 0 ? 1 : 0) :
      0

    if (increment === 0) return []

    return [advance(uq.id, Prisma.sql`LEAST(progress + ${increment}::int, ${target}::int)`, target, now)]
  })
}
