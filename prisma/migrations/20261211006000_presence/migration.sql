-- Realtime presence (phase 4): two privacy switches on the account, both in
-- Ustawienia.
--   showOnline    "Pokazuj, że jestem online". False: the player looks offline
--                 to everyone and is left out of every online list and count.
--   invitePolicy  "Kto może mnie zapraszać": 'everyone' | 'friends' | 'nobody'.
--                 Gates duel challenges and party invites, checked on the
--                 server (lib/socket/social.ts).
-- lastActiveAt already exists; the socket server now writes it at most once
-- every 5 minutes per connected player, as the "ostatnio aktywny" fallback, so
-- the friends list orders by it.
-- Idempotent: every statement is a no-op where the change already landed.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "showOnline" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "invitePolicy" TEXT NOT NULL DEFAULT 'friends';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'User_invitePolicy_check'
  ) THEN
    ALTER TABLE "User" ADD CONSTRAINT "User_invitePolicy_check"
      CHECK ("invitePolicy" IN ('everyone', 'friends', 'nobody'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "User_lastActiveAt_idx" ON "User" ("lastActiveAt");
