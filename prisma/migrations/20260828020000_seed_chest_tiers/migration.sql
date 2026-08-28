-- Seed the three chest tiers and their drop tables.
--
-- This is data, not schema, and it is in a migration on purpose: the daily
-- chest REPLACED the old flat coin reward, so a deploy with no chest tiers has
-- no daily reward at all. `npm start` runs `prisma migrate deploy` and nothing
-- else — there is no seed step — so the tiers have to arrive this way or the
-- feature is dead on arrival in production.
--
-- `prisma/chestSeed.ts` remains the place to re-balance (it also asserts the
-- coin-EV rule); this is only the floor so a fresh database works.
--
-- Idempotent: tiers upsert on their unique key, and entries are only inserted
-- for a tier that has none, so re-running never doubles a drop table.

INSERT INTO "ChestTier" ("key", "name", "rank", "hitsToOpen", "rollCount", "isActive")
VALUES
  ('wood',   'Drewniana skrzynka', 1, 3, 3, true),
  ('silver', 'Srebrna skrzynka',   2, 4, 4, true),
  ('gold',   'Złota skrzynka',     3, 5, 4, true)
ON CONFLICT ("key") DO NOTHING;

-- Drop tables. Coin EV is deliberately below the shop price for the coin-priced
-- tiers (wood 96 vs 250, silver 301 vs 900); only the gem-priced gold chest is
-- allowed to be coin-positive. See lib/chestRoll.ts → expectedCoinValue.
INSERT INTO "ChestDropEntry"
  ("tierId", "kind", "rarity", "weight", "minAmount", "maxAmount", "isGuaranteed", "isActive", "label")
SELECT t."id", v.kind, v.rarity, v.weight, v.min_amount, v.max_amount, v.guaranteed, true, v.label
FROM (
  VALUES
    -- wood
    ('wood',   'coins', 'common',    0,   30,   60, true,  'Monety'),
    ('wood',   'coins', 'common',  300,   20,   45, false, 'Monety'),
    ('wood',   'xp',    'common',  220,   40,   90, false, 'XP'),
    ('wood',   'coins', 'uncommon', 90,   60,  110, false, 'Garść monet'),
    ('wood',   'gems',  'rare',     45,    1,    2, false, 'Gemy'),
    ('wood',   'xp',    'rare',     30,  150,  260, false, 'Duże XP'),
    -- silver
    ('silver', 'coins', 'uncommon',  0,   90,  160, true,  'Monety'),
    ('silver', 'coins', 'common',  300,   60,  120, false, 'Monety'),
    ('silver', 'xp',    'common',  240,  120,  220, false, 'XP'),
    ('silver', 'gems',  'rare',    110,    2,    4, false, 'Gemy'),
    ('silver', 'coins', 'rare',     70,  180,  300, false, 'Sakiewka'),
    ('silver', 'gems',  'epic',     25,    5,    8, false, 'Garść gemów'),
    -- gold
    ('gold',   'gems',  'epic',      0,    4,    7, true,  'Gemy'),
    ('gold',   'coins', 'rare',    260,  250,  450, false, 'Monety'),
    ('gold',   'xp',    'rare',    200,  300,  600, false, 'XP'),
    ('gold',   'gems',  'epic',    140,    3,    6, false, 'Gemy'),
    ('gold',   'coins', 'epic',     60,  600, 1000, false, 'Skarb'),
    ('gold',   'gems',  'legendary', 20,  10,   16, false, 'Skarbiec gemów')
) AS v(tier_key, kind, rarity, weight, min_amount, max_amount, guaranteed, label)
JOIN "ChestTier" t ON t."key" = v.tier_key
WHERE NOT EXISTS (
  SELECT 1 FROM "ChestDropEntry" e WHERE e."tierId" = t."id"
);
