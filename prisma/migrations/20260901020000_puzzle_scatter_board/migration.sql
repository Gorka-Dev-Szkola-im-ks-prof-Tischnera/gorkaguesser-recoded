-- Codzienne puzzle: from a 3×3 swap grid to a scattered ragged jigsaw.
--
-- Hand-authored; `prisma migrate dev` is not used in this repo (AGENTS.md).
-- Every column is nullable or defaulted and every statement is IF NOT EXISTS,
-- so there is no backfill and re-applying this is a no-op.
--
-- ── Nothing is dropped ─────────────────────────────────────────────────────
-- cols, rows, sheetSize, permutation and imageBytes stay. The scoreboard, the
-- admin listing and every PuzzleAttempt row keep working against old days,
-- because none of them touch image bytes. Old rows keep mode = 'grid' and are
-- simply not playable by the new client; GET /api/puzzle reports them as
-- unavailable, which is the same state the page already renders when the
-- generator has not run. `--force` regenerates a date into the new shape.
--
-- ── Two variants, as columns rather than a table ───────────────────────────
-- There will only ever be two: the crop the day opens on, and the one the
-- once-per-run "obróć kamerę" swaps to. A child table would buy extensibility
-- nobody has asked for at the cost of a join on the hottest read in the feature.
-- Both are built offline by scripts/generatePuzzle.ts, because decoding a
-- multi-megapixel panorama must never happen on a request path — server.ts pins
-- libvips to a single worker (see lib/panoramaImage.ts).
--
-- ── No `layout` column, on purpose ─────────────────────────────────────────
-- Persisting piece positions on every drop is 20–40 writes per player per run
-- for a three-minute daily. The client keeps the layout in sessionStorage, which
-- survives the refresh that actually happens (an accidental reload) and does not
-- survive a device switch, which nobody does mid-run. It costs the database
-- nothing. Recorded here so it does not get re-proposed as an oversight.

ALTER TABLE "DailyPuzzle" ADD COLUMN IF NOT EXISTS "mode"       TEXT    NOT NULL DEFAULT 'grid';
ALTER TABLE "DailyPuzzle" ADD COLUMN IF NOT EXISTS "pieceCount" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "DailyPuzzle" ADD COLUMN IF NOT EXISTS "atlasA"     BYTEA;
ALTER TABLE "DailyPuzzle" ADD COLUMN IF NOT EXISTS "atlasAW"    INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DailyPuzzle" ADD COLUMN IF NOT EXISTS "atlasAH"    INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DailyPuzzle" ADD COLUMN IF NOT EXISTS "piecesA"    TEXT    NOT NULL DEFAULT '[]';

ALTER TABLE "DailyPuzzle" ADD COLUMN IF NOT EXISTS "cropLeftB"  INTEGER;
ALTER TABLE "DailyPuzzle" ADD COLUMN IF NOT EXISTS "cropTopB"   INTEGER;
ALTER TABLE "DailyPuzzle" ADD COLUMN IF NOT EXISTS "cropSizeB"  INTEGER;
ALTER TABLE "DailyPuzzle" ADD COLUMN IF NOT EXISTS "atlasB"     BYTEA;
ALTER TABLE "DailyPuzzle" ADD COLUMN IF NOT EXISTS "atlasBW"    INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DailyPuzzle" ADD COLUMN IF NOT EXISTS "atlasBH"    INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DailyPuzzle" ADD COLUMN IF NOT EXISTS "piecesB"    TEXT    NOT NULL DEFAULT '[]';

-- No index on these: variant and rerolledAt are only ever read through the
-- existing ("userId", "puzzleId") unique index on the attempt.
ALTER TABLE "PuzzleAttempt" ADD COLUMN IF NOT EXISTS "variant"      INTEGER   NOT NULL DEFAULT 0;
ALTER TABLE "PuzzleAttempt" ADD COLUMN IF NOT EXISTS "rerolledAt"   TIMESTAMP(3);
ALTER TABLE "PuzzleAttempt" ADD COLUMN IF NOT EXISTS "piecesPlaced" INTEGER   NOT NULL DEFAULT 0;
