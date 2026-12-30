-- A new season starts everybody from level 1 (lib/seasonRoll.ts).
--
-- "levelResetAt" is the one-time marker: the first request that sees a season
-- live and unmarked stores the final standings of the season before it, then
-- puts User.level back to 1 and User.experience to 0, in one transaction.
-- Coins, gems, items, friends, the class and the all-time statistics stay.
--
-- Seasons that started before "Plan lekcji" (2026-12-31 23:00 UTC) are marked
-- as done here, so installing this never resets a season that is already
-- running. "Plan lekcji" is left unmarked on purpose: its reset happens at its
-- start, or on the first request after the update when that lands later.
-- Idempotent.
ALTER TABLE "Season" ADD COLUMN IF NOT EXISTS "levelResetAt" TIMESTAMP(3);

UPDATE "Season"
SET "levelResetAt" = CURRENT_TIMESTAMP
WHERE "levelResetAt" IS NULL AND "startsAt" < TIMESTAMP '2026-12-31 23:00:00';

-- What the seasons page shows next to the rank. 0 on archives from before.
ALTER TABLE "SeasonLeaderboardEntry" ADD COLUMN IF NOT EXISTS "experience" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "SeasonLeaderboardEntry" ADD COLUMN IF NOT EXISTS "passLevel" INTEGER NOT NULL DEFAULT 0;
