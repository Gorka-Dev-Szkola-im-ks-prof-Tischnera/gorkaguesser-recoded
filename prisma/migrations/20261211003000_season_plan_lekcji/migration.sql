-- Phase 3a · season "Plan lekcji" plumbing (agent 3a-A1).
--
-- Hand-authored, like every migration here (AGENTS.md): never `migrate dev`.
-- Every statement is guarded, so the file is a no-op where it already landed.
--
--   * Season gets a stable `key` (slug), a player-facing `name`, planned
--     `startsAt` / `endsAt` and `rolledAt` (when the pass points were reset for
--     it). `number`, `startedAt` and `endedAt` keep their meaning: the admin
--     season reset still archives the leaderboard by setting `endedAt`.
--     lib/season.ts currentSeason() picks the live season by `startsAt`.
--   * The season that is running now (the open row, or a new one when there is
--     none) becomes key '2026-2027', name '2026/2027', ending 2027-01-04 when
--     season "Plan lekcji" (prisma/seedSeasonPlanLekcji.ts) starts.
--   * LevelReward gets `season` (the track it belongs to) and a unique
--     (season, requiredLevel), so a new season's track never inherits the old
--     claims. Existing rows are the 2026/2027 track. A level that somehow holds
--     two rows keeps the active one (the oldest, which the old seed kept); the
--     others move to a private key and are deactivated, so claim history is
--     never deleted.
--   * User gets `seasonXp` (battle-pass points) and `seasonKey` (the season
--     they belong to; a stale key reads as 0 and is reset lazily), plus
--     `equippedNameStyleId` for the nickname style slot.
--   * ShopItem gets `nameEffect` (lib/nameStyles.ts id) and `stickerId`
--     (lib/chatStickers.ts id). Stickers use category 'sticker', name styles
--     'name_style': categories are plain TEXT, so neither needs DDL.

-- ── Season ───────────────────────────────────────────────────────────────────

ALTER TABLE "Season" ADD COLUMN IF NOT EXISTS "key" TEXT;
ALTER TABLE "Season" ADD COLUMN IF NOT EXISTS "name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Season" ADD COLUMN IF NOT EXISTS "startsAt" TIMESTAMP(3);
ALTER TABLE "Season" ADD COLUMN IF NOT EXISTS "endsAt" TIMESTAMP(3);
ALTER TABLE "Season" ADD COLUMN IF NOT EXISTS "rolledAt" TIMESTAMP(3);

-- No open season yet (a fresh database, or one that never ran the admin
-- reset): open the running school-year season now.
INSERT INTO "Season" ("number", "startedAt", "key", "name", "startsAt", "endsAt", "rolledAt")
SELECT n.next, TIMESTAMP '2026-09-01 00:00:00', '2026-2027', '2026/2027',
       TIMESTAMP '2026-09-01 00:00:00', TIMESTAMP '2027-01-04 00:00:00', CURRENT_TIMESTAMP
FROM (SELECT COALESCE(MAX("number"), 0) + 1 AS next FROM "Season") n
WHERE NOT EXISTS (SELECT 1 FROM "Season" WHERE "endedAt" IS NULL)
  AND NOT EXISTS (SELECT 1 FROM "Season" WHERE "key" = '2026-2027');

-- The open season players know as "Sezon 2026/2027".
UPDATE "Season"
SET "key" = '2026-2027',
    "name" = '2026/2027',
    "startsAt" = COALESCE("startsAt", "startedAt"),
    "endsAt" = COALESCE("endsAt", TIMESTAMP '2027-01-04 00:00:00'),
    "rolledAt" = COALESCE("rolledAt", CURRENT_TIMESTAMP)
WHERE "key" IS NULL
  AND "id" = (SELECT "id" FROM "Season" WHERE "endedAt" IS NULL ORDER BY "number" DESC LIMIT 1)
  AND NOT EXISTS (SELECT 1 FROM "Season" WHERE "key" = '2026-2027');

-- Archived seasons: a key and a name from their number.
UPDATE "Season"
SET "key" = 'sezon-' || "number",
    "name" = CASE WHEN "name" = '' THEN "number"::text ELSE "name" END,
    "startsAt" = COALESCE("startsAt", "startedAt"),
    "endsAt" = COALESCE("endsAt", "endedAt"),
    "rolledAt" = COALESCE("rolledAt", "startedAt")
WHERE "key" IS NULL;

UPDATE "Season" SET "startsAt" = "startedAt" WHERE "startsAt" IS NULL;

ALTER TABLE "Season" ALTER COLUMN "key" SET NOT NULL;
ALTER TABLE "Season" ALTER COLUMN "startsAt" SET NOT NULL;
ALTER TABLE "Season" ALTER COLUMN "startsAt" SET DEFAULT CURRENT_TIMESTAMP;
CREATE UNIQUE INDEX IF NOT EXISTS "Season_key_key" ON "Season"("key");

-- ── LevelReward.season ───────────────────────────────────────────────────────

ALTER TABLE "LevelReward" ADD COLUMN IF NOT EXISTS "season" TEXT;
UPDATE "LevelReward" SET "season" = '2026-2027' WHERE "season" IS NULL;

-- Duplicate rows on one level: keep the active one (the oldest of those, the
-- row the old seed kept and existing claims point at), park the rest on a
-- private key.
UPDATE "LevelReward" r
SET "season" = r."season" || '~' || r."id",
    "isActive" = false
WHERE EXISTS (
  SELECT 1 FROM "LevelReward" o
  WHERE o."season" = r."season"
    AND o."requiredLevel" = r."requiredLevel"
    AND o."id" <> r."id"
    AND (o."isActive" > r."isActive" OR (o."isActive" = r."isActive" AND o."id" < r."id"))
);

ALTER TABLE "LevelReward" ALTER COLUMN "season" SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "LevelReward_season_requiredLevel_key" ON "LevelReward"("season", "requiredLevel");

-- ── User ─────────────────────────────────────────────────────────────────────

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "seasonXp" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "seasonKey" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "equippedNameStyleId" INTEGER;

-- The 2026/2027 track used to unlock by account level. Carry every player's
-- tier over: pass points worth exactly their current level on the pass curve
-- (lib/seasonPass.ts: level L costs 600 + 18 * (L - 1) points), plus the same
-- share of the next tier as they hold of their next account level. Capped at
-- tier 100. Only rows that were never touched, so a re-run changes nothing.
UPDATE "User" u
SET "seasonXp" =
      (LEAST(GREATEST(u."level", 1), 100) - 1) * 600
      + 9 * (LEAST(GREATEST(u."level", 1), 100) - 1) * (LEAST(GREATEST(u."level", 1), 100) - 2)
      + CASE
          WHEN u."level" >= 100 THEN 0
          ELSE FLOOR(
            LEAST(1.0, GREATEST(0, u."experience")::float8
              / GREATEST(1.0, FLOOR(100 * POWER(1.07::float8, LEAST(GREATEST(u."level", 1), 100) - 1))))
            * (600 + 18 * (LEAST(GREATEST(u."level", 1), 100) - 1))
          )::int
        END,
    "seasonKey" = '2026-2027'
WHERE u."seasonKey" IS NULL;

-- ── ShopItem ─────────────────────────────────────────────────────────────────

ALTER TABLE "ShopItem" ADD COLUMN IF NOT EXISTS "nameEffect" TEXT;
ALTER TABLE "ShopItem" ADD COLUMN IF NOT EXISTS "stickerId" TEXT;
