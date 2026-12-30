-- Which season a cosmetic was made for (lib/seasonItems.ts).
--
-- When that season is over, the item leaves the shop, the rotation, gifts and
-- bundles. Whoever owns it keeps it and wears it, marked "Zdobyto · <season>".
-- "keepAfterSeason" is the admin's exception: the item stays on sale.
-- Idempotent.
ALTER TABLE "ShopItem" ADD COLUMN IF NOT EXISTS "seasonKey" TEXT;
ALTER TABLE "ShopItem" ADD COLUMN IF NOT EXISTS "keepAfterSeason" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS "ShopItem_seasonKey_idx" ON "ShopItem" ("seasonKey");

-- The cosmetics each season's seed created. Things the shop sold all along
-- (boosts, chests, unlocks, the Stała oferta, and the five catalogue fonts on
-- the 2026/2027 track) only passed through the track and belong to no season.
UPDATE "ShopItem" s
SET "seasonKey" = r."season"
FROM (
  SELECT DISTINCT ON (lr."rewardItemId") lr."rewardItemId", lr."season"
  FROM "LevelReward" lr
  JOIN "Season" se ON se."key" = lr."season"
  WHERE lr."rewardItemId" IS NOT NULL
  ORDER BY lr."rewardItemId", se."startsAt" ASC
) r
WHERE s."id" = r."rewardItemId"
  AND s."seasonKey" IS NULL
  AND s."isPermanent" = false
  AND s."category" IN ('avatar_frame', 'profile_theme', 'title', 'guess_pin', 'name_style', 'sticker', 'font')
  AND NOT (s."category" = 'font' AND r."season" = '2026-2027')
  AND NOT EXISTS (SELECT 1 FROM "ClanReward" c WHERE c."rewardItemId" = s."id");
