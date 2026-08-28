-- Codzienne puzzle -- the daily jigsaw.
--
-- Hand-authored; `prisma migrate dev` is not used in this repo (AGENTS.md).
-- Guarded throughout so it is safe to re-run.
--
-- Two decisions worth recording next to the DDL:
--
--   * There is no puzzleStreak / puzzleBestStreak / lastPuzzleSolvedOn. Solving
--     a puzzle writes a StreakDay row with source 'puzzle', which the streak
--     system already accepts. A second streak system would mean two numbers that
--     drift apart and two calendars that disagree; only the lifetime counter
--     survives, and only because it keeps a "total solved" column off a table
--     scan.
--   * `imageBytes` holds the scrambled sheet. The generator must never run on a
--     request path -- server.ts sets sharp.concurrency(1) on purpose -- and a row
--     survives a redeploy that wipes the filesystem.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "puzzlesSolved" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS "DailyPuzzle" (
  "id"          SERIAL       NOT NULL,
  "date"        TEXT         NOT NULL,
  "panoramaId"  INTEGER      NOT NULL,
  "cropLeft"    INTEGER      NOT NULL,
  "cropTop"     INTEGER      NOT NULL,
  "cropSize"    INTEGER      NOT NULL,
  "cols"        INTEGER      NOT NULL DEFAULT 3,
  "rows"        INTEGER      NOT NULL DEFAULT 3,
  "sheetSize"   INTEGER      NOT NULL DEFAULT 1008,
  "permutation" TEXT         NOT NULL DEFAULT '[]',
  "imageBytes"  BYTEA,
  "generatedAt" TIMESTAMP(3),
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "DailyPuzzle_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "DailyPuzzle_date_key" ON "DailyPuzzle"("date");
CREATE INDEX        IF NOT EXISTS "DailyPuzzle_date_idx" ON "DailyPuzzle"("date");

CREATE TABLE IF NOT EXISTS "PuzzleAttempt" (
  "id"          SERIAL       NOT NULL,
  "userId"      INTEGER      NOT NULL,
  "puzzleId"    INTEGER      NOT NULL,
  "startedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "assembledAt" TIMESTAMP(3),
  "settledAt"   TIMESTAMP(3),
  "assembleMs"  INTEGER,
  "totalMs"     INTEGER,
  "moveCount"   INTEGER      NOT NULL DEFAULT 0,
  "guessesUsed" INTEGER      NOT NULL DEFAULT 0,
  "bestScore"   INTEGER      NOT NULL DEFAULT 0,
  "solved"      BOOLEAN      NOT NULL DEFAULT false,
  "guesses"     TEXT         NOT NULL DEFAULT '[]',
  "coinsEarned" INTEGER      NOT NULL DEFAULT 0,
  "gemsEarned"  INTEGER      NOT NULL DEFAULT 0,
  "xpEarned"    INTEGER      NOT NULL DEFAULT 0,

  CONSTRAINT "PuzzleAttempt_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PuzzleAttempt_userId_puzzleId_key"    ON "PuzzleAttempt"("userId", "puzzleId");
CREATE INDEX        IF NOT EXISTS "PuzzleAttempt_puzzleId_solved_totalMs_idx" ON "PuzzleAttempt"("puzzleId", "solved", "totalMs");
CREATE INDEX        IF NOT EXISTS "PuzzleAttempt_userId_settledAt_idx"   ON "PuzzleAttempt"("userId", "settledAt");

CREATE TABLE IF NOT EXISTS "PuzzleCrop" (
  "id"         SERIAL       NOT NULL,
  "panoramaId" INTEGER      NOT NULL,
  "cropLeft"   INTEGER      NOT NULL,
  "cropTop"    INTEGER      NOT NULL,
  "cropSize"   INTEGER      NOT NULL,
  "note"       TEXT         NOT NULL DEFAULT '',
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "PuzzleCrop_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PuzzleCrop_panoramaId_cropLeft_cropTop_key" ON "PuzzleCrop"("panoramaId", "cropLeft", "cropTop");
CREATE INDEX        IF NOT EXISTS "PuzzleCrop_panoramaId_idx"                  ON "PuzzleCrop"("panoramaId");

DO $$ BEGIN
  ALTER TABLE "DailyPuzzle" ADD CONSTRAINT "DailyPuzzle_panoramaId_fkey"
    FOREIGN KEY ("panoramaId") REFERENCES "Panorama"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "PuzzleAttempt" ADD CONSTRAINT "PuzzleAttempt_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "PuzzleAttempt" ADD CONSTRAINT "PuzzleAttempt_puzzleId_fkey"
    FOREIGN KEY ("puzzleId") REFERENCES "DailyPuzzle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "PuzzleCrop" ADD CONSTRAINT "PuzzleCrop_panoramaId_fkey"
    FOREIGN KEY ("panoramaId") REFERENCES "Panorama"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
