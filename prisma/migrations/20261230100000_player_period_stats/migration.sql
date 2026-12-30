-- Points, games and wins per player and period (lib/periodStats.ts).
--
-- Until now User.totalScore, gamesPlayed and wins were the season's numbers:
-- the admin season reset put them back to zero. From here they are all-time
-- and never reset. The season ranking, the ranking of the month and the year
-- in numbers read this table instead: "season:<Season.key>", "month:YYYY-MM"
-- and "year:YYYY", one row per player and period, written next to every match
-- payout. A new season or month starts by itself, because it has no rows yet.
--
-- Idempotent: every statement is a no-op where the change already landed.
CREATE TABLE IF NOT EXISTS "PlayerPeriodStat" (
  "userId"    INTEGER      NOT NULL,
  "period"    TEXT         NOT NULL,
  "points"    INTEGER      NOT NULL DEFAULT 0,
  "games"     INTEGER      NOT NULL DEFAULT 0,
  "wins"      INTEGER      NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PlayerPeriodStat_pkey" PRIMARY KEY ("userId", "period")
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PlayerPeriodStat_userId_fkey') THEN
    ALTER TABLE "PlayerPeriodStat" ADD CONSTRAINT "PlayerPeriodStat_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "PlayerPeriodStat_period_points_idx" ON "PlayerPeriodStat" ("period", "points" DESC);

-- Backfill, so nobody's season disappears on the day this lands.
--
-- The season that ran before "Plan lekcji" (which starts at 2026-12-31 23:00
-- UTC) and the year 2026. The admin season reset put totalScore, gamesPlayed
-- and wins back to zero, left versusWins alone and archived the best players
-- of the season it closed ("endedAt" is the moment of the reset). So:
--   * the season is what the account says today, and its won matches are
--     User.wins without the solo games that scored since the reset: "wins"
--     here means matches won against people, User.wins counts both;
--   * the year is that plus what was before the reset: the archived row, or
--     for a player below the archived places at least the solo games, which
--     all have a date. Without a reset the account already holds everything.
WITH live AS (
  SELECT "key" FROM "Season"
  WHERE "endedAt" IS NULL AND "startsAt" < TIMESTAMP '2026-12-31 23:00:00'
  ORDER BY "startsAt" DESC, "number" DESC
  LIMIT 1
), reset AS (
  SELECT MAX("endedAt") AS "at" FROM "Season" WHERE "endedAt" < TIMESTAMP '2026-12-31 23:00:00'
), solo AS (
  SELECT g."userId",
         COUNT(*) FILTER (WHERE g."totalScore" > 0 AND (reset."at" IS NULL OR g."completedAt" >= reset."at")) AS "scored",
         COUNT(*) FILTER (WHERE g."completedAt" >= TIMESTAMP '2026-01-01 00:00:00' AND g."completedAt" < reset."at") AS "gamesBefore",
         COALESCE(SUM(g."totalScore") FILTER (WHERE g."completedAt" >= TIMESTAMP '2026-01-01 00:00:00' AND g."completedAt" < reset."at"), 0) AS "pointsBefore"
  FROM "GameSession" g CROSS JOIN reset
  WHERE g."status" = 'completed'
  GROUP BY g."userId"
), archived AS (
  SELECT e."userId", SUM(e."gamesPlayed") AS "games", SUM(e."totalScore") AS "points"
  FROM "SeasonLeaderboardEntry" e
  JOIN "Season" s ON s."id" = e."seasonId"
  WHERE s."endedAt" >= TIMESTAMP '2026-01-01 00:00:00' AND s."endedAt" < TIMESTAMP '2026-12-31 23:00:00'
  GROUP BY e."userId"
)
INSERT INTO "PlayerPeriodStat" ("userId", "period", "points", "games", "wins")
SELECT u."id", 'season:' || live."key", u."totalScore", u."gamesPlayed",
       LEAST(u."versusWins", GREATEST(0, u."wins" - COALESCE(solo."scored", 0)))::int
FROM "User" u
CROSS JOIN live
LEFT JOIN solo ON solo."userId" = u."id"
WHERE u."gamesPlayed" > 0
UNION ALL
SELECT u."id", 'year:2026',
       (u."totalScore" + GREATEST(COALESCE(archived."points", 0), COALESCE(solo."pointsBefore", 0)))::int,
       (u."gamesPlayed" + GREATEST(COALESCE(archived."games", 0), COALESCE(solo."gamesBefore", 0)))::int,
       u."versusWins"
FROM "User" u
LEFT JOIN solo ON solo."userId" = u."id"
LEFT JOIN archived ON archived."userId" = u."id"
WHERE u."gamesPlayed" + COALESCE(archived."games", 0) + COALESCE(solo."gamesBefore", 0) > 0
ON CONFLICT ("userId", "period") DO NOTHING;

-- Finished solo games have a date, so they can be told apart. This month and
-- everything after it counts for its month; when the update lands after New
-- Year, the solo games played since then belong to "Plan lekcji" and to 2027.
INSERT INTO "PlayerPeriodStat" ("userId", "period", "points", "games")
SELECT g."userId", 'month:' || to_char(g."completedAt", 'YYYY-MM'), SUM(g."totalScore")::int, COUNT(*)::int
FROM "GameSession" g
WHERE g."status" = 'completed' AND g."completedAt" >= TIMESTAMP '2026-12-01 00:00:00'
GROUP BY 1, 2
ON CONFLICT ("userId", "period") DO NOTHING;

INSERT INTO "PlayerPeriodStat" ("userId", "period", "points", "games")
SELECT g."userId", 'season:plan-lekcji', SUM(g."totalScore")::int, COUNT(*)::int
FROM "GameSession" g
WHERE g."status" = 'completed' AND g."completedAt" >= TIMESTAMP '2026-12-31 23:00:00'
  AND EXISTS (SELECT 1 FROM "Season" s WHERE s."key" = 'plan-lekcji')
GROUP BY 1
ON CONFLICT ("userId", "period") DO NOTHING;

INSERT INTO "PlayerPeriodStat" ("userId", "period", "points", "games")
SELECT g."userId", 'year:2027', SUM(g."totalScore")::int, COUNT(*)::int
FROM "GameSession" g
WHERE g."status" = 'completed' AND g."completedAt" >= TIMESTAMP '2027-01-01 00:00:00'
GROUP BY 1
ON CONFLICT ("userId", "period") DO NOTHING;
