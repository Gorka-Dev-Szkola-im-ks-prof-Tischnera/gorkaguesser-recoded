-- Codzienne puzzle: a wider crop, and enough stored geometry to reveal it.
--
-- Hand-authored; `prisma migrate dev` is not used in this repo (AGENTS.md).
-- Every column is defaulted and every statement is IF NOT EXISTS, so there is
-- no backfill and re-applying this is a no-op.
--
-- ── recipe ─────────────────────────────────────────────────────────────────
-- The generator used to skip any day that already had a row, which was right
-- while the only reason to rebuild was corruption. It stops being right the
-- moment the shape of a puzzle changes: the scheduler builds a week ahead every
-- night, so seven days of the old shape sit in the table with nothing to
-- dislodge them. `recipe` is the version of the recipe that produced a row —
-- scripts/generatePuzzle.ts rebuilds anything older than PUZZLE_RECIPE, and
-- leaves alone any day somebody has already played, because swapping the atlas
-- under a live attempt would strand every piece the player has placed.
--
-- Existing rows default to 0, which is below every recipe number, so the next
-- nightly run rebuilds the unplayed ones. That is the intent: they were cut
-- through a 27 degree keyhole and the new recipe cuts an 81 degree one.
--
-- ── panoWidth / panoHeight ─────────────────────────────────────────────────
-- The end of a run now shows the whole panorama with the solved crop framed on
-- it. Turning cropLeft/cropTop/cropSize into a yaw needs the source image's
-- dimensions, and re-measuring them at reveal time would mean decoding a
-- multi-megapixel equirectangular JPEG on a request path — exactly what
-- lib/panoramaImage.ts forbids. The generator has the image open already, so it
-- writes them down.
--
-- 0 means "generated before this column existed": the reveal still opens the
-- 360, it just cannot aim it, so nothing has to be backfilled.

ALTER TABLE "DailyPuzzle" ADD COLUMN IF NOT EXISTS "recipe"     INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DailyPuzzle" ADD COLUMN IF NOT EXISTS "panoWidth"  INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DailyPuzzle" ADD COLUMN IF NOT EXISTS "panoHeight" INTEGER NOT NULL DEFAULT 0;
