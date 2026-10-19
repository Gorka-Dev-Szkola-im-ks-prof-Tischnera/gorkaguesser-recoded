-- Class clans and anti-cheat.
--
-- Hand-authored, like every migration here: `prisma migrate dev` is not used in
-- this repo (see AGENTS.md). Every statement is guarded, so the file is a no-op
-- wherever the change already landed.
--
-- Design notes worth keeping next to the DDL:
--   * Clans are school classes. ClanMembership is keyed by user, so a player is
--     in at most one class; `pledgedAt` is when they accepted the no-bots rule.
--   * ClanContribution is per (class, player, Season.number). It belongs to the
--     class, not the player, so switching classes never takes points away from
--     the class they were earned for. A bot ban deletes the banned accounts'
--     rows for the running season.
--   * GameRound.serverElapsedMs is the round time measured on the server. The
--     client-reported `timeTakenMs` cannot be trusted on its own; the gap
--     between the two is one of the bot signals.
--   * AccountSignal stores HMACs of IP addresses and of the gg_did device
--     cookie, never the raw values. AltLink is a moderator's verdict on a pair
--     of accounts; only "confirmed" links widen a bot ban.

-- AlterTable
ALTER TABLE "GameRound" ADD COLUMN IF NOT EXISTS "serverElapsedMs" INTEGER;

-- CreateTable
CREATE TABLE IF NOT EXISTS "Clan" (
    "id" SERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "motto" TEXT NOT NULL DEFAULT '',
    "color" TEXT NOT NULL DEFAULT '#FF3D9A',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Clan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ClanMembership" (
    "userId" INTEGER NOT NULL,
    "clanId" INTEGER NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pledgedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClanMembership_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ClanContribution" (
    "id" SERIAL NOT NULL,
    "clanId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "season" INTEGER NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClanContribution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ClanDailyPoints" (
    "userId" INTEGER NOT NULL,
    "day" TEXT NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ClanDailyPoints_pkey" PRIMARY KEY ("userId","day")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ClanReward" (
    "id" SERIAL NOT NULL,
    "clanId" INTEGER NOT NULL,
    "tier" INTEGER NOT NULL,
    "pointsNeeded" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT '🎁',
    "rewardType" TEXT NOT NULL,
    "rewardValue" INTEGER NOT NULL DEFAULT 0,
    "rewardItemId" INTEGER,

    CONSTRAINT "ClanReward_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ClanRewardClaim" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "rewardId" INTEGER NOT NULL,
    "season" INTEGER NOT NULL,
    "claimedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClanRewardClaim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "BotFlag" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "severity" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "signals" JSONB NOT NULL,
    "hits" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedById" INTEGER,
    "reviewedAt" TIMESTAMP(3),
    "note" TEXT,

    CONSTRAINT "BotFlag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "AccountSignal" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "hits" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "AccountSignal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "AltLink" (
    "id" SERIAL NOT NULL,
    "userAId" INTEGER NOT NULL,
    "userBId" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "reviewedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AltLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Clan_slug_key" ON "Clan"("slug");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Clan_name_key" ON "Clan"("name");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ClanMembership_clanId_idx" ON "ClanMembership"("clanId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ClanContribution_clanId_season_idx" ON "ClanContribution"("clanId", "season");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ClanContribution_season_idx" ON "ClanContribution"("season");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ClanContribution_clanId_userId_season_key" ON "ClanContribution"("clanId", "userId", "season");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ClanReward_clanId_tier_key" ON "ClanReward"("clanId", "tier");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ClanRewardClaim_userId_rewardId_season_key" ON "ClanRewardClaim"("userId", "rewardId", "season");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "BotFlag_status_lastSeenAt_idx" ON "BotFlag"("status", "lastSeenAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "BotFlag_userId_status_idx" ON "BotFlag"("userId", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AccountSignal_kind_hash_idx" ON "AccountSignal"("kind", "hash");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AccountSignal_lastSeenAt_idx" ON "AccountSignal"("lastSeenAt");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "AccountSignal_userId_kind_hash_key" ON "AccountSignal"("userId", "kind", "hash");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AltLink_userBId_idx" ON "AltLink"("userBId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "AltLink_userAId_userBId_key" ON "AltLink"("userAId", "userBId");

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ClanMembership_userId_fkey') THEN
    ALTER TABLE "ClanMembership" ADD CONSTRAINT "ClanMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ClanMembership_clanId_fkey') THEN
    ALTER TABLE "ClanMembership" ADD CONSTRAINT "ClanMembership_clanId_fkey" FOREIGN KEY ("clanId") REFERENCES "Clan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ClanContribution_clanId_fkey') THEN
    ALTER TABLE "ClanContribution" ADD CONSTRAINT "ClanContribution_clanId_fkey" FOREIGN KEY ("clanId") REFERENCES "Clan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ClanContribution_userId_fkey') THEN
    ALTER TABLE "ClanContribution" ADD CONSTRAINT "ClanContribution_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ClanReward_clanId_fkey') THEN
    ALTER TABLE "ClanReward" ADD CONSTRAINT "ClanReward_clanId_fkey" FOREIGN KEY ("clanId") REFERENCES "Clan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ClanReward_rewardItemId_fkey') THEN
    ALTER TABLE "ClanReward" ADD CONSTRAINT "ClanReward_rewardItemId_fkey" FOREIGN KEY ("rewardItemId") REFERENCES "ShopItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ClanRewardClaim_userId_fkey') THEN
    ALTER TABLE "ClanRewardClaim" ADD CONSTRAINT "ClanRewardClaim_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ClanRewardClaim_rewardId_fkey') THEN
    ALTER TABLE "ClanRewardClaim" ADD CONSTRAINT "ClanRewardClaim_rewardId_fkey" FOREIGN KEY ("rewardId") REFERENCES "ClanReward"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'BotFlag_userId_fkey') THEN
    ALTER TABLE "BotFlag" ADD CONSTRAINT "BotFlag_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AccountSignal_userId_fkey') THEN
    ALTER TABLE "AccountSignal" ADD CONSTRAINT "AccountSignal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AltLink_userAId_fkey') THEN
    ALTER TABLE "AltLink" ADD CONSTRAINT "AltLink_userAId_fkey" FOREIGN KEY ("userAId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AltLink_userBId_fkey') THEN
    ALTER TABLE "AltLink" ADD CONSTRAINT "AltLink_userBId_fkey" FOREIGN KEY ("userBId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
