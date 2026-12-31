import { prisma } from '@/lib/prisma'
import type { PassStep } from '@/lib/apiTypes'
import type { SeasonInfo } from '@/lib/season'
import { passProgress } from '@/lib/seasonPass'

/**
 * What one game did to the battle pass: the level before, the level after, and
 * the prizes in between that the player can take now. The end of a game shows
 * them and claims each one through POST /api/level-rewards.
 *
 * `seasonXpBefore` and `seasonXpAfter` come from the payout itself
 * (`Granted` in lib/grants.ts), so two games that end at the same moment never
 * report the same step twice.
 *
 * Called after the payout is through, so it never throws: a game must not end
 * in an error over a list of prizes. They wait on the pass either way.
 *
 * No 'server-only' import: the socket server pays versus matches.
 */
export async function passStep(
  userId: number,
  season: Pick<SeasonInfo, 'key'>,
  seasonXpBefore: number,
  seasonXpAfter: number,
): Promise<PassStep> {
  const from = passProgress(seasonXpBefore).level
  const to = passProgress(seasonXpAfter).level
  if (from >= to) return { from, to, unlocked: [] }

  try {
    const rows = await prisma.levelReward.findMany({
      where: {
        season: season.key,
        isActive: true,
        requiredLevel: { gt: from, lte: to },
        claimed: { none: { userId } },
      },
      orderBy: { requiredLevel: 'asc' },
      select: {
        id: true, requiredLevel: true, name: true, rewardType: true, rewardValue: true,
        rewardItem: {
          select: {
            name: true, category: true, rarity: true, icon: true, imageUrl: true, frameEffect: true,
            titleEffect: true, pinEffect: true, nameEffect: true, stickerId: true,
          },
        },
      },
    })
    return {
      from,
      to,
      unlocked: rows.map(({ requiredLevel, rewardItem, ...row }) => ({ ...row, level: requiredLevel, item: rewardItem })),
    }
  } catch (err) {
    console.error('[pass step]', err instanceof Error ? err.message : err)
    return { from, to, unlocked: [] }
  }
}
