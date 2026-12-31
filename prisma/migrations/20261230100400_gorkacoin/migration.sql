-- The GorkaCoin: a real coin, 100 pieces, handed over at school
-- (lib/gorkaCoin.ts). Buying one costs 10 000 coins and 1 000 gems at once and
-- creates an order; until it is handed over the player can cancel and gets
-- everything back. Prizes (first place of the month, contests, help) are
-- orders too, only nobody paid for them. Idempotent.
CREATE TABLE IF NOT EXISTS "CoinSettings" (
  "id"           INTEGER      NOT NULL DEFAULT 1,
  "total"        INTEGER      NOT NULL DEFAULT 100,
  "shopLeft"     INTEGER      NOT NULL DEFAULT 0,
  "rankLeft"     INTEGER      NOT NULL DEFAULT 0,
  "otherLeft"    INTEGER      NOT NULL DEFAULT 0,
  "autoRanking"  BOOLEAN      NOT NULL DEFAULT false,
  "onePerPerson" BOOLEAN      NOT NULL DEFAULT true,
  "updatedAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CoinSettings_pkey" PRIMARY KEY ("id")
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CoinSettings_pools_check') THEN
    ALTER TABLE "CoinSettings" ADD CONSTRAINT "CoinSettings_pools_check"
      CHECK ("id" = 1 AND "shopLeft" >= 0 AND "rankLeft" >= 0 AND "otherLeft" >= 0);
  END IF;
END $$;

-- Half of the coins go on sale, the rest waits. The prize for the best of the
-- month stays off until an admin gives it coins in the panel (tab "monety"):
-- the ranking promises a coin only while that pool has one.
INSERT INTO "CoinSettings" ("id", "total", "shopLeft", "rankLeft", "otherLeft", "autoRanking", "onePerPerson")
VALUES (1, 100, 50, 0, 0, false, true)
ON CONFLICT ("id") DO NOTHING;

CREATE TABLE IF NOT EXISTS "CoinOrder" (
  "id"         SERIAL       NOT NULL,
  "userId"     INTEGER      NOT NULL,
  "source"     TEXT         NOT NULL,
  "note"       TEXT         NOT NULL DEFAULT '',
  "discord"    TEXT         NOT NULL DEFAULT '',
  "instagram"  TEXT         NOT NULL DEFAULT '',
  "pickup"     TEXT         NOT NULL DEFAULT 'any',
  "status"     TEXT         NOT NULL DEFAULT 'new',
  "serial"     INTEGER,
  "paidCoins"  INTEGER      NOT NULL DEFAULT 0,
  "paidGems"   INTEGER      NOT NULL DEFAULT 0,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "closedAt"   TIMESTAMP(3),
  "closedById" INTEGER,
  CONSTRAINT "CoinOrder_pkey" PRIMARY KEY ("id")
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CoinOrder_userId_fkey') THEN
    ALTER TABLE "CoinOrder" ADD CONSTRAINT "CoinOrder_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CoinOrder_values_check') THEN
    ALTER TABLE "CoinOrder" ADD CONSTRAINT "CoinOrder_values_check"
      CHECK (
        "source" IN ('shop', 'ranking', 'contest', 'help', 'other')
        AND "status" IN ('new', 'done', 'cancelled')
        AND "pickup" IN ('long_break', 'before', 'after', 'any')
      );
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "CoinOrder_serial_key" ON "CoinOrder" ("serial");
CREATE INDEX IF NOT EXISTS "CoinOrder_status_createdAt_idx" ON "CoinOrder" ("status", "createdAt");
CREATE INDEX IF NOT EXISTS "CoinOrder_userId_idx" ON "CoinOrder" ("userId");
-- One bought coin per person, whatever two parallel requests do. A partial
-- index, so Prisma does not know about it (it reports P2002 all the same).
-- "One per person" across prizes too is CoinSettings.onePerPerson, in code.
CREATE UNIQUE INDEX IF NOT EXISTS "CoinOrder_one_bought_key" ON "CoinOrder" ("userId")
  WHERE "source" = 'shop' AND "status" <> 'cancelled';

-- The best of the month, stored once when the month is over.
CREATE TABLE IF NOT EXISTS "MonthlyResult" (
  "month"       TEXT         NOT NULL,
  "userId"      INTEGER,
  "username"    TEXT         NOT NULL DEFAULT '',
  "displayName" TEXT         NOT NULL DEFAULT '',
  "points"      INTEGER      NOT NULL DEFAULT 0,
  "games"       INTEGER      NOT NULL DEFAULT 0,
  "coinOrderId" INTEGER,
  "closedAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MonthlyResult_pkey" PRIMARY KEY ("month")
);
CREATE UNIQUE INDEX IF NOT EXISTS "MonthlyResult_coinOrderId_key" ON "MonthlyResult" ("coinOrderId");

-- A real thing must not be paid for by watching ads, so the part of a balance
-- that came from rewarded ads is counted apart (lib/spend.ts). It buys
-- everything else and is spent first. It starts at zero for everybody: ads
-- watched before this update do not count against anyone.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "adCoins" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "adGems" INTEGER NOT NULL DEFAULT 0;
