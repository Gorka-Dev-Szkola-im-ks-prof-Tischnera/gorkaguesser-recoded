-- Streak ledger + chests (Phase 2 of the reward layer).
--
-- Hand-authored, like every migration in this repo: `prisma migrate dev` is not
-- used here. Everything is guarded so re-running is a no-op.

-- ── Streak ───────────────────────────────────────────────────────────────────
-- `dailyStreak` already exists and stays THE counter; these add the memory
-- around it so a calendar can be drawn and a best run remembered.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "streakLastDay" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "streakBest" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "streakFreezes" INTEGER NOT NULL DEFAULT 0;

-- Seed the new columns from the daily-reward history that already exists, so
-- nobody's current run resets to zero the day this ships.
UPDATE "User"
   SET "streakLastDay" = to_char("lastDailyClaimedAt" AT TIME ZONE 'UTC', 'YYYY-MM-DD'),
       "streakBest"    = GREATEST("streakBest", "dailyStreak")
 WHERE "lastDailyClaimedAt" IS NOT NULL
   AND "streakLastDay" IS NULL;

CREATE TABLE IF NOT EXISTS "StreakDay" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "day" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "frozen" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StreakDay_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "StreakDay_userId_day_key" ON "StreakDay"("userId", "day");
CREATE INDEX IF NOT EXISTS "StreakDay_userId_day_idx" ON "StreakDay"("userId", "day");

-- ── Chests ───────────────────────────────────────────────────────────────────
ALTER TABLE "ShopItem" ADD COLUMN IF NOT EXISTS "chestTierKey" TEXT;

CREATE TABLE IF NOT EXISTS "ChestTier" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rank" INTEGER NOT NULL DEFAULT 1,
    "hitsToOpen" INTEGER NOT NULL DEFAULT 3,
    "rollCount" INTEGER NOT NULL DEFAULT 3,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChestTier_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ChestTier_key_key" ON "ChestTier"("key");

CREATE TABLE IF NOT EXISTS "ChestDropEntry" (
    "id" SERIAL NOT NULL,
    "tierId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "rarity" TEXT NOT NULL DEFAULT 'common',
    "weight" INTEGER NOT NULL DEFAULT 100,
    "minAmount" INTEGER NOT NULL DEFAULT 0,
    "maxAmount" INTEGER NOT NULL DEFAULT 0,
    "itemId" INTEGER,
    "label" TEXT,
    "isGuaranteed" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ChestDropEntry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ChestDropEntry_tierId_isActive_idx" ON "ChestDropEntry"("tierId", "isActive");

CREATE TABLE IF NOT EXISTS "ChestOpening" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "tierId" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "dayKey" TEXT,
    "loot" TEXT NOT NULL,
    "seed" TEXT NOT NULL,
    "rolledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "collectedAt" TIMESTAMP(3),

    CONSTRAINT "ChestOpening_pkey" PRIMARY KEY ("id")
);

-- Postgres treats NULLs as distinct, so this caps the DAILY chest at one per
-- user per day while leaving shop-bought openings unlimited.
CREATE UNIQUE INDEX IF NOT EXISTS "ChestOpening_userId_source_dayKey_key" ON "ChestOpening"("userId", "source", "dayKey");
CREATE INDEX IF NOT EXISTS "ChestOpening_userId_collectedAt_idx" ON "ChestOpening"("userId", "collectedAt");

-- ── Foreign keys ─────────────────────────────────────────────────────────────
-- ADD CONSTRAINT has no IF NOT EXISTS, so each one is wrapped to stay re-runnable.
DO $$ BEGIN
  ALTER TABLE "StreakDay" ADD CONSTRAINT "StreakDay_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "ChestDropEntry" ADD CONSTRAINT "ChestDropEntry_tierId_fkey"
    FOREIGN KEY ("tierId") REFERENCES "ChestTier"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "ChestDropEntry" ADD CONSTRAINT "ChestDropEntry_itemId_fkey"
    FOREIGN KEY ("itemId") REFERENCES "ShopItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "ChestOpening" ADD CONSTRAINT "ChestOpening_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "ChestOpening" ADD CONSTRAINT "ChestOpening_tierId_fkey"
    FOREIGN KEY ("tierId") REFERENCES "ChestTier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
