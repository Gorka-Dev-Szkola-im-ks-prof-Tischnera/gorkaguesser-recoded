-- Phase 3a · no exclusives (agent 3a-A1). Data only.
--
-- Every season cosmetic used to be created as a "limited edition" with no end
-- date: always buyable, wearing a "Limitowane" tape that was never true. They
-- become ordinary shop items that come and go with the rotation
-- (lib/shopRotation.ts), and "Limited Neonowa" with them. Its rarity tier
-- "limited" turns into "legendary"; the tier itself is retired.
--
-- Class titles ("Ekipa 2B", "Legenda 2B") are the one real exclusive and stay
-- exactly as they are: lib/clans.ts creates them as limited editions that
-- expired at the epoch, and they hang off ClanReward, so both guards below
-- leave them alone. Safe to re-run: the second pass matches nothing.

UPDATE "ShopItem" s
SET "isLimitedEdition" = false,
    "limitedUntil" = NULL
WHERE s."isLimitedEdition" = true
  AND (
    s."id" IN (SELECT lr."rewardItemId" FROM "LevelReward" lr WHERE lr."rewardItemId" IS NOT NULL)
    OR s."name" = 'Limited Neonowa'
  )
  AND NOT EXISTS (SELECT 1 FROM "ClanReward" c WHERE c."rewardItemId" = s."id")
  AND (s."limitedUntil" IS NULL OR s."limitedUntil" > TIMESTAMP '1971-01-01 00:00:00');

UPDATE "ShopItem" s
SET "rarity" = 'legendary'
WHERE s."rarity" = 'limited'
  AND NOT EXISTS (SELECT 1 FROM "ClanReward" c WHERE c."rewardItemId" = s."id");
