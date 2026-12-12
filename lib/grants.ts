import { prisma } from '@/lib/prisma'
import { handleLevelUp } from '@/lib/levelUtils'
import { seasonXpSyncOp } from '@/lib/season'

/**
 * One way to hand a player currency.
 *
 * The repo grants coins/gems/XP from about a dozen places, each with its own
 * hand-written `user.update({ coins: { increment } })` and its own idea of
 * whether XP should level you up. New reward surfaces — chests, the daily
 * puzzle — go through here instead of adding to that pile.
 *
 * **Grants made here are deliberately UNBOOSTED.** Personal XP/coin boost items
 * multiply *gameplay* rewards; letting them also multiply a chest or a puzzle
 * payout would mean stockpiling chests and opening them all under a boost, and
 * 9 of the 11 existing grant sites are unboosted anyway. If a future surface
 * genuinely should be boosted, it must say so explicitly at the call site.
 *
 * Returns un-awaited Prisma ops, matching `buildQuestProgressUpdates` and
 * `planStreakTouch`, so a caller can fold everything into one `$transaction`.
 */

export interface Grant {
  coins?: number
  gems?: number
  xp?: number
}

/** The Prisma writes `planGrant` produces, typed off the real calls so callers can spread them into a `$transaction` array with no cast. */
type GrantOp = ReturnType<typeof prisma.user.update> | ReturnType<typeof prisma.user.updateMany>

export interface GrantPlan {
  coins: number
  gems: number
  xp: number
  /** Level after the XP is applied — unchanged when `xp` is 0. */
  newLevel: number
  newXP: number
  leveledUp: boolean
  ops: GrantOp[]
}

/**
 * @param user  The player's current level/experience. Read them in the same
 *              query that decided the reward, so the level-up maths sees the
 *              value the caller reasoned about.
 * @param opts.seasonKey  `passPointsKey(currentSeason())` from lib/season.ts.
 *              XP also earns the same number of battle-pass points; with the
 *              key the plan first zeroes points left over from an older
 *              season. Without it (SEASON_PREVIEW, or the season could not be
 *              read) the points are only incremented.
 */
export function planGrant(
  userId: number,
  user: { level: number; experience: number },
  grant: Grant,
  opts: { seasonKey?: string } = {},
): GrantPlan {
  const coins = Math.max(0, Math.round(grant.coins ?? 0))
  const gems = Math.max(0, Math.round(grant.gems ?? 0))
  const xp = Math.max(0, Math.round(grant.xp ?? 0))

  const { newLevel, newXP } = xp > 0
    ? handleLevelUp(user.level, user.experience, xp)
    : { newLevel: user.level, newXP: user.experience }

  const ops: GrantOp[] = [
    ...(xp > 0 && opts.seasonKey ? [seasonXpSyncOp(userId, opts.seasonKey)] : []),
    prisma.user.update({
      where: { id: userId },
      data: {
        ...(coins > 0 ? { coins: { increment: coins } } : {}),
        ...(gems > 0 ? { gems: { increment: gems } } : {}),
        ...(xp > 0 ? { experience: newXP, level: newLevel, seasonXp: { increment: xp } } : {}),
      },
    }),
  ]

  return { coins, gems, xp, newLevel, newXP, leveledUp: newLevel > user.level, ops }
}
