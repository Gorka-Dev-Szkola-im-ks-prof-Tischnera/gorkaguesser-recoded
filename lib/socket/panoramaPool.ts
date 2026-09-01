import { prisma } from '@/lib/prisma'

/**
 * Pick `n` random active panorama ids, excluding the (0, 0) placeholder.
 *
 * The one query every round-start / repick path shares: `create_room`,
 * `change_settings`, `startRound`'s elimination-mode overflow pick,
 * `quickMatch:join`, `bot_match:start` and `finishGame`'s play-again repick
 * all used to run this same `$queryRaw` inline, six verbatim copies of it.
 */
export async function pickRandomPanoramaIds(n: number): Promise<number[]> {
  const selected = await prisma.$queryRaw<{ id: number }[]>`
    SELECT id FROM "Panorama" WHERE "isActive" = true AND NOT (x = 0 AND y = 0) ORDER BY RANDOM() LIMIT ${n}
  `
  return (selected as { id: number }[]).map((p) => p.id)
}
