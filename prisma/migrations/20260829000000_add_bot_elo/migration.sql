-- Bots and the ELO ladder.
--
-- Hand-authored, like every migration here: `prisma migrate dev` is not used in
-- this repo (see AGENTS.md). Guarded throughout so it is safe to re-run and safe
-- against a database that already drifted.
--
-- Design notes worth keeping next to the DDL:
--   * Bots are CODE, not rows. lib/bots/roster.ts owns the ten of them, so there
--     is no Bot table; `botKey` is a plain string and `botElo` is denormalised
--     onto the match so re-tuning a bot never rewrites past results.
--   * `matchRef` is the idempotency key. It is minted when the match starts and
--     settling is keyed on it, so a reconnect, a double finish or a retried
--     request cannot move a rating twice.
--   * The ladder is deliberately separate from `versusWins` / `versusWinStreak`.
--     Beating a bot must not touch a human leaderboard.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "botElo"           INTEGER NOT NULL DEFAULT 1000;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "botPeakElo"       INTEGER NOT NULL DEFAULT 1000;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "botMatchesPlayed" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "botMatchesWon"    INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "botLastPlayedAt"  TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "User_botElo_idx" ON "User"("botElo");

CREATE TABLE IF NOT EXISTS "BotMatch" (
  "id"          SERIAL       NOT NULL,
  "matchRef"    TEXT         NOT NULL,
  "userId"      INTEGER      NOT NULL,
  "botKey"      TEXT         NOT NULL,
  "botElo"      INTEGER      NOT NULL,
  "roomCode"    TEXT         NOT NULL,
  "rounds"      INTEGER      NOT NULL,
  "playerScore" INTEGER      NOT NULL,
  "botScore"    INTEGER      NOT NULL,
  "result"      TEXT         NOT NULL,
  "eloBefore"   INTEGER      NOT NULL,
  "eloAfter"    INTEGER      NOT NULL,
  "eloDelta"    INTEGER      NOT NULL,
  "paid"        BOOLEAN      NOT NULL DEFAULT false,
  "coinsEarned" INTEGER      NOT NULL DEFAULT 0,
  "xpEarned"    INTEGER      NOT NULL DEFAULT 0,
  "gamemode"    TEXT         NOT NULL DEFAULT 'standard',
  "restriction" TEXT         NOT NULL DEFAULT 'none',
  "modifiers"   TEXT         NOT NULL DEFAULT '[]',
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "BotMatch_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "BotMatch_matchRef_key"      ON "BotMatch"("matchRef");
CREATE INDEX        IF NOT EXISTS "BotMatch_userId_createdAt_idx" ON "BotMatch"("userId", "createdAt");
CREATE INDEX        IF NOT EXISTS "BotMatch_botKey_idx"           ON "BotMatch"("botKey");

DO $$ BEGIN
  ALTER TABLE "BotMatch"
    ADD CONSTRAINT "BotMatch_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
