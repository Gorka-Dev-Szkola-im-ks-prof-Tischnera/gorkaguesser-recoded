-- Phase 3b: the season frame "Ramka Lodowa" (frameEffect 'frost') shared its
-- name, word for word and flipped, with the shop's "Lodowa Ramka" (ice). The
-- frost frame now draws icicles and a snow cap, so it is renamed "Ramka Sopli".
--
-- The season seed (prisma/seedSummerRewards.ts) finds its ShopItem by name, so
-- the row is renamed here rather than left for the seed, which would otherwise
-- create a second item and orphan everyone who already owns the first.
-- Both statements are no-ops once the rename has landed.

UPDATE "ShopItem"
SET "name" = 'Ramka Sopli'
WHERE "name" = 'Ramka Lodowa'
  AND "frameEffect" = 'frost'
  AND NOT EXISTS (SELECT 1 FROM "ShopItem" WHERE "name" = 'Ramka Sopli');

UPDATE "LevelReward"
SET "name" = 'Ramka Sopli',
    "description" = replace("description", 'Ramka Lodowa', 'Ramka Sopli')
WHERE "name" = 'Ramka Lodowa';
