-- AlterTable
ALTER TABLE "User" ADD COLUMN "displayName" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "SeasonLeaderboardEntry" ADD COLUMN "displayName" TEXT NOT NULL DEFAULT '';

-- Backfill: set displayName = username for all existing users
UPDATE "User" SET "displayName" = "username" WHERE "displayName" = '';

-- Backfill: set displayName = username for all existing season entries
UPDATE "SeasonLeaderboardEntry" SET "displayName" = "username" WHERE "displayName" = '';
