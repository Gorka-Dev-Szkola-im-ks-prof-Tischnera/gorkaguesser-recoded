import { prisma } from '@/lib/prisma'
import { Prisma } from '@/lib/generated/prisma/client'
import { handleLevelUp, xpForLevel } from '@/lib/levelUtils'
import { passPointsKey } from '@/lib/seasonPass'

/**
 * One way to hand a player XP, coins and gems.
 *
 * Every reward goes through here: games, versus, bot matches, quests, chests,
 * the daily puzzle and the class pass. It is ONE atomic UPDATE. The database
 * adds the XP to the row as it is at that moment and works out the level
 * itself, so two payouts at once both count, and one that started before a
 * season reset (lib/seasonRoll.ts) lands on level 1 instead of bringing the old
 * level back. A level computed here from an earlier read could do neither.
 *
 * **Grants are paid as given, no boost is added.** Personal XP and coin boosts
 * multiply gameplay rewards only; letting them multiply a chest or a puzzle
 * payout would mean stockpiling chests and opening them all under a boost. The
 * two surfaces that are boosted (a solo game, a versus match) multiply before
 * they call this.
 *
 * Returns an un-awaited Prisma op, matching `buildQuestProgressUpdates` and
 * `planStreakTouch`, so a caller can fold everything into one `$transaction`:
 *
 *   const grant = planGrant(userId, { coins, xp }, season)
 *   const [, row] = await prisma.$transaction([guard, grant.op, ...more])
 *   const after = grant.read(row)
 */

export interface Grant {
  coins?: number
  gems?: number
  xp?: number
}

/** Where a grant left the player. */
export interface Granted {
  level: number
  /** XP inside that level. */
  experience: number
  levelsGained: number
  /** Pass points around this grant, for `passStep` (lib/passStep.ts). */
  seasonXpBefore: number
  seasonXpAfter: number
}

interface GrantRow {
  level: number
  experience: number
  seasonXp: number
}

export interface GrantPlan {
  coins: number
  gems: number
  xp: number
  op: Prisma.PrismaPromise<GrantRow[]>
  /** What the transaction answered for `op`. */
  read: (rows: GrantRow[]) => Granted
}

/**
 * Total XP from zero to reach level 1, 2, 3 and so on: the curve of
 * lib/levelUtils.ts in a shape SQL can search. It ends at the first level whose
 * cost does not fit `User.experience` (a 32-bit integer), so nobody climbs past
 * the end of it.
 */
const LEVEL_TOTALS: number[] = [0]
while (xpForLevel(LEVEL_TOTALS.length) < 2 ** 31) {
  LEVEL_TOTALS.push(LEVEL_TOTALS[LEVEL_TOTALS.length - 1] + xpForLevel(LEVEL_TOTALS.length))
}

/**
 * For a FROM: one row whose `curve.xp[L]` is the total to reach level L, so
 * `width_bucket(total, curve.xp)` is the level a total is worth.
 */
export const LEVEL_CURVE = Prisma.raw(`(SELECT ARRAY[${LEVEL_TOTALS.join(',')}]::bigint[] AS xp) curve`)

/**
 * SQL over `"User" u`: do the player's pass points come from a season older than `key`? No key means the running season,
 * or the one before it as long as `key` waits for its roll (lib/seasonRoll.ts).
 */
const stalePoints = (key: string) => Prisma.sql`(CASE WHEN u."seasonKey" IS NULL THEN EXISTS (
  SELECT 1 FROM "Season" ours WHERE ours.key = ${key} AND ours."levelResetAt" IS NULL AND ours."rolledAt" IS NULL
) ELSE u."seasonKey" <> ${key} AND NOT EXISTS (
  SELECT 1 FROM "Season" theirs JOIN "Season" ours ON ours.key = ${key}
   WHERE theirs.key = u."seasonKey" AND theirs."startsAt" > ours."startsAt") END)`

/**
 * SQL over `"User" u`: the season a payout counts for when its caller read
 * `key` as the live one. A player who is in a newer season already means that
 * the season changed a moment after that read, so the payout belongs there.
 */
export const payoutSeason = (key: string) =>
  Prisma.sql`(CASE WHEN u."seasonKey" IS NULL OR ${stalePoints(key)} THEN ${key} ELSE u."seasonKey" END)`

/**
 * @param season  The season from `currentSeason()`. XP earns the same number of
 *              battle-pass points, and points left over from an older season
 *              are dropped first. Under SEASON_PREVIEW, and with null when the
 *              season could not be read, they are only added.
 */
export function planGrant(
  userId: number,
  grant: Grant,
  season: { key: string; preview: boolean } | null,
): GrantPlan {
  const coins = Math.max(0, Math.round(grant.coins ?? 0))
  const gems = Math.max(0, Math.round(grant.gems ?? 0))
  const xp = Math.max(0, Math.round(grant.xp ?? 0))
  const key = passPointsKey(season)

  const stale = key ? stalePoints(key) : Prisma.sql`false`
  const total = Prisma.sql`(curve.xp[u.level] + u.experience + ${xp})`
  // A level past the end of the curve can only come from an admin's import: it stays, the XP is added.
  const climbs = Prisma.sql`u.level BETWEEN 1 AND ${LEVEL_TOTALS.length}`

  const op = prisma.$queryRaw<GrantRow[]>`
    UPDATE "User" u SET
      coins = u.coins + ${coins},
      gems = u.gems + ${gems},
      level = CASE WHEN ${climbs} THEN width_bucket(${total}, curve.xp) ELSE u.level END,
      experience = CASE WHEN ${climbs} THEN ${total} - curve.xp[width_bucket(${total}, curve.xp)] ELSE u.experience + ${xp} END,
      "seasonXp" = CASE WHEN ${stale} THEN 0 ELSE u."seasonXp" END + ${xp},
      "seasonKey" = CASE WHEN ${stale} THEN ${key ?? null} ELSE u."seasonKey" END
    FROM ${LEVEL_CURVE}
    WHERE u.id = ${userId}
    RETURNING u.level, u.experience, u."seasonXp"`

  return {
    coins, gems, xp, op,
    read: (rows) => {
      const row = rows[0]
      if (!row) throw new Error(`grant: no account ${userId}`)
      const before = (LEVEL_TOTALS[row.level - 1] ?? 0) + row.experience - xp
      return {
        level: row.level,
        experience: row.experience,
        levelsGained: row.level <= LEVEL_TOTALS.length ? row.level - handleLevelUp(1, 0, before).newLevel : 0,
        seasonXpBefore: row.seasonXp - xp,
        seasonXpAfter: row.seasonXp,
      }
    },
  }
}
