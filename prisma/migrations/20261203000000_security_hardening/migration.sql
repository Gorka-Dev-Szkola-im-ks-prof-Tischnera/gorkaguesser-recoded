-- Security hardening before the repo goes public.
--
-- Hand-authored, like every migration here: `prisma migrate dev` is not used in
-- this repo (see AGENTS.md). Every statement is guarded, so the file is a no-op
-- wherever the change already landed.
--
--   * GameRound gets a unique (sessionId, roundNumber). The guess route checked
--     for an existing round on a stale read, so a burst of parallel requests
--     could insert the same round many times and finish paid for every copy.
--     Existing duplicates are removed first (the lowest id per round is kept),
--     or the index build would fail.
--   * GuestSession gets an unguessable `token` and an `answeredRounds` counter.
--     The guest guess route used to accept any sequential id and any round, any
--     number of times, which made it a free answer-key oracle.
--   * DailyFreeClaim gets a `day` (UTC YYYY-MM-DD) with a unique (userId,
--     itemId, day), so parallel claims of the same daily free item collide in
--     the database instead of each passing a stale "not claimed yet" read.
--     Older rows keep a NULL day; Postgres does not compare NULLs, so they
--     never block anything.

-- GameRound: one row per round
DELETE FROM "GameRound" a
USING "GameRound" b
WHERE a."sessionId" = b."sessionId"
  AND a."roundNumber" = b."roundNumber"
  AND a."id" > b."id";

CREATE UNIQUE INDEX IF NOT EXISTS "GameRound_sessionId_roundNumber_key"
  ON "GameRound"("sessionId", "roundNumber");

-- GuestSession: bearer token and round counter
ALTER TABLE "GuestSession" ADD COLUMN IF NOT EXISTS "token" TEXT;
ALTER TABLE "GuestSession" ADD COLUMN IF NOT EXISTS "answeredRounds" INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS "GuestSession_token_key" ON "GuestSession"("token");

-- DailyFreeClaim: one claim per user, item and UTC day
ALTER TABLE "DailyFreeClaim" ADD COLUMN IF NOT EXISTS "day" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "DailyFreeClaim_userId_itemId_day_key"
  ON "DailyFreeClaim"("userId", "itemId", "day");
