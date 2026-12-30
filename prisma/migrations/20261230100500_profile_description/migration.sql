-- The description on the profile gets a look and small facts (lib/bio.ts), an
-- own cover picture remembers which part of it shows, and the welcome cards of
-- an update are remembered on the account (lib/welcome.ts). Idempotent.
--
--   bioStyle     "say" (speech bubble) | "note" (yellow note) | "tape" | "neon"
--   bioFacts     { "floor": "P2", "mode": "versus", "when": "night" }, each from
--                a fixed list, checked on write and again on read
--   bannerY      0 to 100, percent from the top
--   welcomeSeen  key of the newest welcome cards this account has seen
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "bioStyle" TEXT NOT NULL DEFAULT 'say';
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "bioFacts" JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "bannerY" INTEGER NOT NULL DEFAULT 50;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "welcomeSeen" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'User_bioStyle_check') THEN
    ALTER TABLE "User" ADD CONSTRAINT "User_bioStyle_check"
      CHECK ("bioStyle" IN ('say', 'note', 'tape', 'neon'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'User_bannerY_check') THEN
    ALTER TABLE "User" ADD CONSTRAINT "User_bannerY_check" CHECK ("bannerY" BETWEEN 0 AND 100);
  END IF;
END $$;
