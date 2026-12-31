import { prisma } from '@/lib/prisma'
import { Prisma } from '@/lib/generated/prisma/client'
import { LEVEL_BADGE_LEVELS } from '@/lib/badges'
import { LEVEL_CURVE } from '@/lib/grants'
import { BOARD_ORDER, onBoard, seasonPeriod, yearPeriod } from '@/lib/periodStats'
import { SEASON_TRACK_LENGTH, passXpToReach, seasonLabel } from '@/lib/seasonPass'

/**
 * The start of a season: everybody goes back to level 1.
 *
 * A new season takes the account level, the XP inside it and the pass points
 * back to the start. Items, coins, gems, friends, the class and the all-time
 * statistics stay, and so does what a level once gave: its badge and a finished
 * "reach level N" quest are written down before the level goes.
 *
 * Nobody has to press anything. The first look at a season that has started and
 * has no `Season.levelResetAt` runs this (`currentSeason()` in lib/season.ts),
 * a second after midnight or days later, when the update that brings it lands
 * late: then the XP earned since the start counts for the new season, and only
 * for that one. The admin's "Zakończ sezon teraz"
 * (app/api/admin/season-reset) goes through the same function.
 *
 * It is one transaction. Until it commits everybody reads the old season, after
 * it the new one, and a failure leaves nothing behind.
 *
 * No 'server-only' import: the socket server reaches this through lib/season.ts.
 */

/** How long the whole thing may take. Twenty thousand accounts need about two seconds. */
export const ROLL_TRANSACTION = { maxWait: 10_000, timeout: 120_000 } as const

/**
 * How long a new process leaves a due season alone. After a deploy the version
 * before it still finishes its matches for over a minute (`drainingSeconds` in
 * railway.json), and that one saves the level it read before the payout: a game
 * paid in the second of the change would bring an old level back.
 */
const DEPLOY_OVERLAP_S = 180

/** Total pass points to reach tier 1, 2, 3 and so on, for `width_bucket`. */
const PASS_CURVE = Prisma.raw(
  `ARRAY[${Array.from({ length: SEASON_TRACK_LENGTH }, (_, i) => passXpToReach(i + 1)).join(',')}]::int[]`,
)

/**
 * For an update that lands after the start of a season. Its migration
 * (20261230100000) fills the season before and the year from the all-time
 * totals of that moment, and the solo games finished since then have a date, so
 * they already count for the new season and the new year. Here they come out of
 * the old ones. A versus match leaves no date: those stay.
 */
async function takeOutLateGames(tx: Prisma.TransactionClient, lastKey: string, endedAt: Date): Promise<void> {
  const yearEnd = new Date(Date.UTC(endedAt.getUTCFullYear() + 1, 0, 1))
  await tx.$executeRaw`
    UPDATE "PlayerPeriodStat" p SET points = p.points - late.points, games = p.games - late.games
      FROM (
        SELECT mine."userId", mine.period, SUM(g."totalScore")::int AS points, COUNT(*)::int AS games
          FROM (VALUES
            (${seasonPeriod(lastKey)}::text, ${endedAt}::timestamp),
            (${yearPeriod(endedAt)}::text, ${yearEnd}::timestamp)
          ) ended(period, at)
          JOIN "PlayerPeriodStat" mine ON mine.period = ended.period
          JOIN "GameSession" g ON g."userId" = mine."userId" AND g.status = 'completed'
           AND g."completedAt" >= ended.at AND g."completedAt" < mine."updatedAt"
         GROUP BY mine."userId", mine.period
      ) late
     WHERE p."userId" = late."userId" AND p.period = late.period`
}

/**
 * Closes the season before `season` and starts everybody again, inside `tx`.
 * Returns how many players the archive of the old season got, or null when
 * somebody else has already done it.
 */
export async function rollSeason(
  tx: Prisma.TransactionClient,
  season: { id: number; key: string; startsAt: Date },
  now: Date,
): Promise<{ archived: number } | null> {
  // While this waits for a lock, every payout queues up behind it.
  await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`

  // The season's own row is the claim: a second process waits here and then finds it done.
  const [claim] = await tx.$queryRaw<{ rolledAt: Date | null; levelResetAt: Date | null }[]>`
    SELECT "rolledAt", "levelResetAt" FROM "Season" WHERE id = ${season.id} FOR UPDATE`
  if (!claim || claim.levelResetAt) return null

  // A clean cut: payouts on their way finish first and are archived, the next ones wait and count for the new season.
  // EXCLUSIVE also waits for whoever has locked a row and is about to write it (SELECT ... FOR UPDATE in app/api/ads):
  // with a weaker lock the two would end up waiting for each other. Reading goes on.
  await tx.$executeRaw`LOCK TABLE "User" IN EXCLUSIVE MODE`

  const last = await tx.season.findFirst({
    where: { startsAt: { lt: season.startsAt } },
    orderBy: [{ startsAt: 'desc' }, { number: 'desc' }],
    select: { id: true, key: true, name: true, number: true, endedAt: true, entries: { take: 1, select: { id: true } } },
  })

  // Whose points a row holds. A null key is an account that came after the last
  // stamp: `rolledAt` says whether this season has already stamped everybody
  // (an older version did only that at the start of a season).
  const pointsOf = Prisma.sql`COALESCE(u."seasonKey", ${claim.rolledAt ? season.key : (last?.key ?? '')})`
  // What the player has already earned in this season, and the level it is worth. Never below 0, which
  // is no level at all: one broken row must not stop the season for everybody.
  const fresh = Prisma.sql`(CASE WHEN ${pointsOf} = ${season.key} THEN GREATEST(u."seasonXp", 0) ELSE 0 END)::bigint`
  const freshLevel = Prisma.sql`width_bucket(${fresh}, curve.xp)`

  // 1. The final board of the season before, by the rules of the live one, for
  //    everybody who played in it. The level is the one it ended with, so XP
  //    from the new season is taken off again. When an older version has
  //    already zeroed the pass points, the highest prize taken says how far the
  //    pass went.
  let archived = 0
  if (last && last.entries.length === 0) {
    // Only a version older than the period numbers stamps a season without resetting the levels.
    if (claim.rolledAt) await takeOutLateGames(tx, last.key, season.startsAt)
    archived = await tx.$executeRaw`
      INSERT INTO "SeasonLeaderboardEntry" (
        "seasonId", "userId", username, "displayName", "avatarUrl", level, experience,
        "passLevel", "totalScore", "gamesPlayed", wins, rank
      )
      SELECT ${last.id}, u.id, u.username, u."displayName", u."avatarUrl",
             width_bucket(ended.total, curve.xp), ended.total - curve.xp[width_bucket(ended.total, curve.xp)],
             GREATEST(
               width_bucket(CASE WHEN ${pointsOf} = ${last.key} THEN u."seasonXp" ELSE 0 END, ${PASS_CURVE}),
               COALESCE(taken.level, 1)
             ),
             p.points, p.games, p.wins, ROW_NUMBER() OVER (ORDER BY ${BOARD_ORDER})
        FROM "PlayerPeriodStat" p
        JOIN "User" u ON u.id = p."userId"
       CROSS JOIN ${LEVEL_CURVE}
       CROSS JOIN LATERAL (
         SELECT GREATEST(curve.xp[GREATEST(1, LEAST(u.level, cardinality(curve.xp)))] + u.experience - ${fresh}, 0) AS total
       ) ended
        LEFT JOIN (
          SELECT c."userId", MAX(r."requiredLevel") AS level
            FROM "ClaimedReward" c JOIN "LevelReward" r ON r.id = c."rewardId"
           WHERE r.season = ${last.key}
           GROUP BY c."userId"
        ) taken ON taken."userId" = u.id
       WHERE ${onBoard(seasonPeriod(last.key))} AND u."createdAt" < ${season.startsAt}::timestamp`
  }

  // 2. What a level has given stays. Level badges are read off the level, so
  //    from here on they need a row of their own.
  const badges = Object.entries(LEVEL_BADGE_LEVELS).map(([id, level]) => Prisma.sql`(${id}::text, ${level}::int)`)
  const reason = last ? seasonLabel(last.name || String(last.number)) : ''
  await tx.$executeRaw`
    INSERT INTO "UserBadge" ("userId", "badgeId", reason)
    SELECT u.id, badge.id, ${reason}
      FROM "User" u JOIN (VALUES ${Prisma.join(badges)}) badge(id, level) ON u.level >= badge.level
    ON CONFLICT ("userId", "badgeId") DO NOTHING`

  //    "Reach level N": done for good by whoever has been there, from the start for the rest.
  await tx.$executeRaw`
    UPDATE "UserQuest" mine SET
      completed = u.level >= q."requirementValue",
      "completedAt" = CASE WHEN u.level >= q."requirementValue" THEN ${now}::timestamp END,
      progress = CASE WHEN u.level >= q."requirementValue" THEN u.level ELSE ${freshLevel} END
     FROM "Quest" q, "User" u, ${LEVEL_CURVE}
    WHERE q.id = mine."questId" AND u.id = mine."userId" AND q."requirementType" = 'reach_level'
      AND NOT mine.completed AND (mine."expiresAt" IS NULL OR mine."expiresAt" > ${now}::timestamp)`
  //    Quest rows are only made when a player plays or opens the list (lib/questWindows.ts).
  await tx.$executeRaw`
    INSERT INTO "UserQuest" ("userId", "questId", progress, completed, "completedAt")
    SELECT u.id, q.id, u.level, true, ${now}::timestamp
      FROM "Quest" q JOIN "User" u ON u.level >= q."requirementValue"
     WHERE q."requirementType" = 'reach_level' AND q.type = 'permanent' AND q."isActive"
       AND NOT EXISTS (
         SELECT 1 FROM "UserQuest" mine
          WHERE mine."userId" = u.id AND mine."questId" = q.id AND mine."expiresAt" IS NULL
       )`

  // 3. Everybody starts again.
  await tx.$executeRaw`
    UPDATE "User" u SET
      level = ${freshLevel},
      experience = ${fresh} - curve.xp[${freshLevel}],
      "seasonXp" = ${fresh},
      "seasonKey" = ${season.key}
    FROM ${LEVEL_CURVE}`

  if (last && !last.endedAt) await tx.season.update({ where: { id: last.id }, data: { endedAt: season.startsAt } })
  await tx.season.update({ where: { id: season.id }, data: { levelResetAt: now, rolledAt: claim.rolledAt ?? now } })
  return { archived }
}

/**
 * Rolls to `season` when it has started and nobody has done it yet. Never
 * throws: after a failure, and in the first minutes of a deploy, the old levels
 * stay for a while, stale pass points read as 0 (`effectiveSeasonXp`), and the
 * next refresh of the season tries again. Resolves with false while that is still to be done.
 */
export async function rollIfDue(
  season: { id: number; key: string; startsAt: Date; endedAt: Date | null; levelResetAt: Date | null },
  now: Date,
): Promise<boolean> {
  if (season.levelResetAt || season.endedAt || season.startsAt > now) return true
  if (process.env.NODE_ENV === 'production' && process.uptime() < DEPLOY_OVERLAP_S) return false
  try {
    const done = await prisma.$transaction((tx) => rollSeason(tx, season, now), ROLL_TRANSACTION)
    if (done) console.log(`[season roll] ${season.key} has started, ${done.archived} players in the archive of the last one`)
    return true
  } catch (err) {
    console.error('[season roll]', err instanceof Error ? err.message : err)
    return false
  }
}
