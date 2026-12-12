-- Phase 0 · stability (agent B).
--
-- Hand-authored, like every migration here: `prisma migrate dev` is not used in
-- this repo (see AGENTS.md). Every statement is guarded, so the file is a no-op
-- wherever the change already landed.
--
--   * GameSession gets `roundHandedOutAt`: when the current round's panorama
--     was handed to the client (POST /api/game/start for round 1,
--     POST /api/game/round for the rest). The solo per-round time limit is
--     measured from it, so time spent reading the previous round's result no
--     longer counts against the next round. Older rows keep NULL and fall back
--     to the previous round's completedAt.
--   * Friendship gets an index on (addresseeId, status). Incoming requests and
--     the "is there already a request either way" checks filter on the
--     addressee, which had no index of its own (the unique index leads with
--     requesterId).
--   * The "Nauczyciel" title description was seeded with two Cyrillic letters
--     ("dyrekt" + U+043E U+0440). prisma/seedTitles.ts is create-only, so the
--     fixed seed never rewrites an existing row; this does, and only that row.

-- GameSession: round hand-out clock
ALTER TABLE "GameSession" ADD COLUMN IF NOT EXISTS "roundHandedOutAt" TIMESTAMP(3);

-- Friendship: incoming lookups
CREATE INDEX IF NOT EXISTS "Friendship_addresseeId_status_idx"
  ON "Friendship"("addresseeId", "status");

-- ShopItem: Latin "dyrektor" in the Nauczyciel title (no-op once fixed)
UPDATE "ShopItem"
   SET "description" = 'Wie o szkole więcej niż dyrektor.'
 WHERE "name" = 'Nauczyciel'
   AND "description" = 'Wie o szkole więcej niż dyrekt' || chr(1086) || chr(1088) || '.';
