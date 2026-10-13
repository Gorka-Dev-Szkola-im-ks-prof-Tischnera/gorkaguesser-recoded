-- Guess-pin cosmetics: the first cosmetic class that shows during play.
--
-- Hand-authored, like every migration here: `prisma migrate dev` is not used in
-- this repo (see AGENTS.md). Both statements are guarded, so the file is a
-- no-op wherever the change already landed.
--
-- Design notes worth keeping next to the DDL:
--   * `ShopItem.pinEffect` is the sibling of `frameEffect` and `titleEffect`:
--     the item row names the effect, and the renderer resolves it against the
--     PINS registry in components/guessPins.tsx. Resolving by `name` instead
--     was what made boosts un-activatable when an item got renamed, which is
--     why `boostKind` exists; a pin starts out with a key column for the same
--     reason.
--   * `User.equippedPinId` is the fifth equipped slot, so it is a plain
--     nullable INTEGER exactly like `equippedFontId`. None of the four existing
--     slots carries a foreign key to "ShopItem" — the equip route checks
--     ownership against UserInventory before it writes, and a retired item has
--     to be allowed to keep sitting in the column. Adding a constraint here
--     and not there would be the odd one out.

ALTER TABLE "ShopItem" ADD COLUMN IF NOT EXISTS "pinEffect" TEXT;

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "equippedPinId" INTEGER;
