-- Shorter boosts, and real art on every functional shop item.
--
-- Hand-authored; `prisma migrate dev` is not used in this repo (AGENTS.md).
-- Idempotent: every statement is an UPDATE whose WHERE still matches after it
-- has run once, so re-applying changes nothing.
--
-- ── What changes ────────────────────────────────────────────────────────────
--   free XP boost   2 h  ->  5 min
--   XP Boost x2    24 h  ->  20 min
--   Coins Boost    12 h  ->  20 min
--
-- This converts the rows that ALREADY exist, not just the seed — an item
-- sitting unused in somebody's backpack resolves its duration from the ShopItem
-- row at activation time, so updating the row is what converts it.
--
-- Boosts that are ALREADY RUNNING are deliberately left alone: their expiry is
-- stamped on the User row and the player paid gems for that length under the
-- old terms. They expire on their own within a day.
--
-- ── The rename ──────────────────────────────────────────────────────────────
-- The duration comes OUT of the item names. "XP Boost x2 (24h)" meant that
-- every change to a boost's length was also a rename, and two things resolve
-- these items by name: prisma/seedSummerRewards.ts (which grants them as
-- level rewards) and the legacy fallback in /api/boost/activate. Both silently
-- stop working when a name drifts. The description carries the duration now.

-- ── Durations ───────────────────────────────────────────────────────────────

-- Free daily boost: 5 minutes. Matched first, because its name also contains
-- "xp boost" and it must not be caught by the paid rule below.
UPDATE "ShopItem"
   SET "boostKind"       = 'xp',
       "boostMultiplier" = 1.5,
       "boostDurationMs" = 300000,
       "description"     = 'Codzienny darmowy boost do doświadczenia. Działa 5 minut.'
 WHERE lower("name") LIKE '%darmowy xp boost%';

-- Paid XP boost: 20 minutes, and the duration leaves the name.
UPDATE "ShopItem"
   SET "boostKind"       = 'xp',
       "boostMultiplier" = 2.0,
       "boostDurationMs" = 1200000,
       "name"            = 'XP Boost x2',
       "description"     = 'Podwaja zdobywane doświadczenie przez 20 minut.'
 WHERE lower("name") LIKE 'xp boost x2%'
    OR lower("name") LIKE 'xp boost ×2%';

-- Coins boost: 20 minutes.
UPDATE "ShopItem"
   SET "boostKind"       = 'coins',
       "boostMultiplier" = 1.5,
       "boostDurationMs" = 1200000,
       "name"            = 'Coins Boost x1.5',
       "description"     = 'Zwiększa zdobywane monety o 50% przez 20 minut.'
 WHERE lower("name") LIKE 'coins boost%'
    OR lower("name") LIKE 'coin boost%';

-- ── Art ─────────────────────────────────────────────────────────────────────
--
-- Functional and consumable items used a bare emoji, which reads as a
-- placeholder next to the die-cut art everywhere else in the app. `icon` stays
-- as the last-resort fallback: the shop renders it only when `imageUrl` is null.
--
-- Cosmetics are NOT touched. Frames and themes draw their own live previews
-- (gradient rings, theme swatches) rather than a static image, and those are on
-- the do-not-restyle list in DESIGN_ASSETS.md.

UPDATE "ShopItem" SET "imageUrl" = '/gg/assets/boost-potion.png'
 WHERE "imageUrl" IS NULL AND lower("name") LIKE 'xp boost x2%';

UPDATE "ShopItem" SET "imageUrl" = '/gg/assets/boost-potion-coins.png'
 WHERE "imageUrl" IS NULL AND lower("name") LIKE 'coins boost%';

UPDATE "ShopItem" SET "imageUrl" = '/gg/assets/boost-orb.png'
 WHERE "imageUrl" IS NULL AND lower("name") LIKE '%darmowy xp boost%';

UPDATE "ShopItem" SET "imageUrl" = '/gg/assets/chest-wood-closed.png'
 WHERE "imageUrl" IS NULL AND "chestTierKey" = 'wood';

UPDATE "ShopItem" SET "imageUrl" = '/gg/assets/chest-silver-closed.png'
 WHERE "imageUrl" IS NULL AND "chestTierKey" = 'silver';

UPDATE "ShopItem" SET "imageUrl" = '/gg/assets/chest-gold-closed.png'
 WHERE "imageUrl" IS NULL AND "chestTierKey" = 'gold';

UPDATE "ShopItem" SET "imageUrl" = '/gg/assets/frame-picture.png'
 WHERE "imageUrl" IS NULL AND lower("name") LIKE '%odblokowanie banera%';

UPDATE "ShopItem" SET "imageUrl" = '/gg/assets/sparkle-star.png'
 WHERE "imageUrl" IS NULL AND lower("name") LIKE '%animowany avatar%';

UPDATE "ShopItem" SET "imageUrl" = '/gg/assets/confetti.png'
 WHERE "imageUrl" IS NULL AND lower("name") LIKE '%animowany baner%';
