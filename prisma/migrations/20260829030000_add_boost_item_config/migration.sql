-- Move boost configuration out of the item NAME and onto the row.
--
-- `/api/boost/activate` used to call resolveBoost(item.name) and match on
-- lowercased substrings ("xp boost x2", "darmowy xp boost", "coins boost").
-- Renaming a shop item -- in the seed or through the admin panel -- silently
-- made every copy of it un-activatable: the route returns 400 "Unknown boost
-- type" and the item stays stuck in the player's backpack forever.
--
-- The route still falls back to the name match, so this migration is additive
-- and safe to apply before or after the code lands.

ALTER TABLE "ShopItem" ADD COLUMN IF NOT EXISTS "boostKind" TEXT;
ALTER TABLE "ShopItem" ADD COLUMN IF NOT EXISTS "boostMultiplier" DOUBLE PRECISION;
ALTER TABLE "ShopItem" ADD COLUMN IF NOT EXISTS "boostDurationMs" INTEGER;

-- Backfill the three seeded consumables by the same names the route matched,
-- so an existing database gains the columns already populated. Guarded on NULL
-- so a re-run never overwrites a value an admin has since changed.
UPDATE "ShopItem"
   SET "boostKind" = 'xp', "boostMultiplier" = 2.0, "boostDurationMs" = 86400000
 WHERE "boostKind" IS NULL
   AND (lower("name") LIKE '%xp boost x2%' OR lower("name") LIKE '%xp boost ×2%');

UPDATE "ShopItem"
   SET "boostKind" = 'xp', "boostMultiplier" = 1.5, "boostDurationMs" = 7200000
 WHERE "boostKind" IS NULL
   AND lower("name") LIKE '%darmowy xp boost%';

UPDATE "ShopItem"
   SET "boostKind" = 'coins', "boostMultiplier" = 1.5, "boostDurationMs" = 43200000
 WHERE "boostKind" IS NULL
   AND (lower("name") LIKE '%coins boost%' OR lower("name") LIKE '%coin boost%');
