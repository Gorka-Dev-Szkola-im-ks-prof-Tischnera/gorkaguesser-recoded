-- Social phase (4-B): badges, the profile showcase, per-mode versus records.
-- Idempotent: every statement is a no-op where the change already landed.

-- Badges an admin hands out ("Oficjalny współtwórca", "Moderator",
-- "Łowca bugów"). Derived badges (streaks, level, versus wins, GorkaAPI) are
-- computed from data by lib/badges.ts and never stored here. One row per
-- (player, badge): granting twice is a no-op, so the "Potwierdź błąd" button
-- on a contact thread cannot grant or notify twice.
-- grantedById has no foreign key, like Notification.actorId: removing an
-- admin account must not take the badges they gave away with it.
CREATE TABLE IF NOT EXISTS "UserBadge" (
  "id"          SERIAL       NOT NULL,
  "userId"      INTEGER      NOT NULL,
  "badgeId"     TEXT         NOT NULL,
  "grantedById" INTEGER,
  "reason"      TEXT         NOT NULL DEFAULT '',
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UserBadge_pkey" PRIMARY KEY ("id")
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'UserBadge_userId_fkey') THEN
    ALTER TABLE "UserBadge" ADD CONSTRAINT "UserBadge_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "UserBadge_userId_badgeId_key" ON "UserBadge" ("userId", "badgeId");
CREATE INDEX IF NOT EXISTS "UserBadge_badgeId_idx" ON "UserBadge" ("badgeId");

-- Up to three pinned badges or owned cosmetics on the profile, in order:
-- [{"kind":"badge","id":"streak_30"},{"kind":"item","id":123}]. Validated on
-- write (PUT /api/profile/showcase) and re-checked on read, so a sold or
-- revoked entry simply drops out.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "showcase" JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Human versus record per mode, written next to the match payout
-- (lib/socket/matchFinish.ts). Bot matches keep their own ladder (BotMatch,
-- User.botElo) and never land here. Feeds the profile's "mecze", "wygrane"
-- and "najlepszy tryb".
CREATE TABLE IF NOT EXISTS "VersusModeStat" (
  "userId"    INTEGER      NOT NULL,
  "mode"      TEXT         NOT NULL,
  "matches"   INTEGER      NOT NULL DEFAULT 0,
  "wins"      INTEGER      NOT NULL DEFAULT 0,
  "bestScore" INTEGER      NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VersusModeStat_pkey" PRIMARY KEY ("userId", "mode")
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'VersusModeStat_userId_fkey') THEN
    ALTER TABLE "VersusModeStat" ADD CONSTRAINT "VersusModeStat_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Blocks are Friendship rows with status 'blocked' and the blocker as
-- requesterId (lib/friends.ts). "Who blocked me" reads by addressee and
-- status, which the existing (addresseeId, status) index already serves; the
-- blocker's side reads by requesterId and status:
CREATE INDEX IF NOT EXISTS "Friendship_requesterId_status_idx" ON "Friendship" ("requesterId", "status");

-- Chat reports land in the existing Report queue with reason 'chat'; reads
-- of one reporter's pending reports go by reporter.
CREATE INDEX IF NOT EXISTS "Report_reporterId_status_idx" ON "Report" ("reporterId", "status");
