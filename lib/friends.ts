/**
 * The social graph, read side.
 *
 * `Friendship` is one row per pair with `requesterId` / `addresseeId` and a
 * free-text `status`. Two things about it bite every new consumer:
 *
 *  1. The `@@unique([requesterId, addresseeId])` is DIRECTIONAL — (A,B) and
 *     (B,A) are both legal as far as Postgres is concerned. Application code in
 *     `app/api/friends/[userId]/route.ts` is the only thing preventing the
 *     duplicate, so any query has to look in both directions.
 *  2. There is no cap on friend count, and the connection pool is `max: 3`. An
 *     unbounded `IN (...)` built from a friend list is a real hazard on a box
 *     that is also running the socket server.
 */

import { prisma } from '@/lib/prisma'

/**
 * Hard ceiling on how many friends feed a single query.
 *
 * Nobody at this school has 200 friends, and if they somehow do, a leaderboard
 * that shows the first 200 is a far better failure than a query that pins the
 * pool.
 */
export const MAX_FRIENDS_IN_QUERY = 200

/**
 * Ids of everyone who has an accepted friendship with `userId`.
 *
 * Does not include the caller — add them explicitly where a comparison should
 * feature the player themselves.
 */
export async function getFriendIds(userId: number): Promise<number[]> {
  const rows = await prisma.friendship.findMany({
    where: {
      status: 'accepted',
      OR: [{ requesterId: userId }, { addresseeId: userId }],
    },
    select: { requesterId: true, addresseeId: true },
    take: MAX_FRIENDS_IN_QUERY,
  })

  const ids = new Set<number>()
  for (const row of rows) {
    ids.add(row.requesterId === userId ? row.addresseeId : row.requesterId)
  }
  ids.delete(userId)
  return Array.from(ids)
}
