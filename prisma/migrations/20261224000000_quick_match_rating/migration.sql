-- A rating for quick matches between two people.
--
-- Hand-authored, like every migration here (see AGENTS.md), and guarded
-- throughout, so a second run changes nothing.
--
--   * "quickRating" is separate from "botElo" (the bot ladder) and from
--     "versusWins" (a plain count). "quickRatedMatches" counts only the matches
--     that moved it, because the first ones move it further (lib/bots/elo.ts).
--   * One "QuickRatedMatch" row per rated match, for both players. "matchRef"
--     is minted when the queue makes the room and is UNIQUE, so a match that is
--     settled twice loses on the index and rolls back (the "BotMatch" rule).
--   * There is no index on "quickRating": it is read by account id, never
--     sorted. That also keeps this file short on the "User" table: both columns
--     have a constant default, so PostgreSQL 11+ adds them without a rewrite.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "quickRating"       INTEGER NOT NULL DEFAULT 1000;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "quickRatedMatches" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS "QuickRatedMatch" (
  "id"            SERIAL       NOT NULL,
  "matchRef"      TEXT         NOT NULL,
  "playerAId"     INTEGER      NOT NULL,
  "playerBId"     INTEGER      NOT NULL,
  "ratingABefore" INTEGER      NOT NULL,
  "ratingAAfter"  INTEGER      NOT NULL,
  "ratingBBefore" INTEGER      NOT NULL,
  "ratingBAfter"  INTEGER      NOT NULL,
  "result"        TEXT         NOT NULL,
  "gamemode"      TEXT         NOT NULL,
  "roomCode"      TEXT         NOT NULL,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "QuickRatedMatch_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "QuickRatedMatch_not_self" CHECK ("playerAId" <> "playerBId")
);

CREATE UNIQUE INDEX IF NOT EXISTS "QuickRatedMatch_matchRef_key"            ON "QuickRatedMatch"("matchRef");
CREATE INDEX        IF NOT EXISTS "QuickRatedMatch_playerAId_createdAt_idx" ON "QuickRatedMatch"("playerAId", "createdAt");
CREATE INDEX        IF NOT EXISTS "QuickRatedMatch_playerBId_createdAt_idx" ON "QuickRatedMatch"("playerBId", "createdAt");

DO $$ BEGIN
  ALTER TABLE "QuickRatedMatch"
    ADD CONSTRAINT "QuickRatedMatch_playerAId_fkey"
    FOREIGN KEY ("playerAId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "QuickRatedMatch"
    ADD CONSTRAINT "QuickRatedMatch_playerBId_fkey"
    FOREIGN KEY ("playerBId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
