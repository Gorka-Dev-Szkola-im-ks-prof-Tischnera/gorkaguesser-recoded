-- Eksploruj: put the 360s on the map, and let a room be a box.
--
-- Hand-authored; `prisma migrate dev` is not used in this repo (AGENTS.md).
-- Every statement is IF NOT EXISTS and every new column is nullable or
-- defaulted, so there is no backfill step and re-applying this is a no-op.
--
-- ── Why the panoramas can be published at all ──────────────────────────────
-- Eksploruj shows a panorama's exact x/y, which is the answer to a game round.
-- That was safe to do only once rounds stopped naming their panorama: the game
-- now serves spheres from an opaque signed reference and sends neither the id
-- nor the file path (lib/panoramaToken.ts). `showInExplore` therefore defaults
-- to true — a school map with holes in it is not a map — and exists for the
-- occasional 360 an admin would rather keep as a game-only surprise.
--
-- ── Why rectangles, given the circle argument ──────────────────────────────
-- The MapArea header argues for circles because a polygon editor is unusable
-- with a thumb, and that still holds for someone standing in the room mapping
-- it on a phone. But a classroom is a rectangle: a circle over one either
-- spills into the corridor or misses the corners. So there are two shapes now,
-- and still no polygons — vertex handles, self-intersection and an undo stack
-- buy nothing for a building made of boxes.

ALTER TABLE "Panorama" ADD COLUMN IF NOT EXISTS "description"   TEXT    NOT NULL DEFAULT '';
ALTER TABLE "Panorama" ADD COLUMN IF NOT EXISTS "showInExplore" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Panorama" ADD COLUMN IF NOT EXISTS "northYaw"      DOUBLE PRECISION;

CREATE INDEX IF NOT EXISTS "Panorama_isActive_showInExplore_idx"
  ON "Panorama"("isActive", "showInExplore");

ALTER TABLE "MapArea" ADD COLUMN IF NOT EXISTS "shape"      TEXT             NOT NULL DEFAULT 'circle';
ALTER TABLE "MapArea" ADD COLUMN IF NOT EXISTS "width"      DOUBLE PRECISION NOT NULL DEFAULT 120;
ALTER TABLE "MapArea" ADD COLUMN IF NOT EXISTS "height"     DOUBLE PRECISION NOT NULL DEFAULT 120;
ALTER TABLE "MapArea" ADD COLUMN IF NOT EXISTS "panoramaId" INTEGER;

CREATE INDEX IF NOT EXISTS "MapArea_panoramaId_idx" ON "MapArea"("panoramaId");

-- ON DELETE SET NULL: removing a 360 must not take the room description with
-- it. The area keeps its footprint and simply stops offering a sphere.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'MapArea_panoramaId_fkey'
  ) THEN
    ALTER TABLE "MapArea"
      ADD CONSTRAINT "MapArea_panoramaId_fkey"
      FOREIGN KEY ("panoramaId") REFERENCES "Panorama"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Labels dropped from inside a 360. Not MapArea columns: an area is a footprint
-- on a plan, a hotspot is a direction from one viewpoint, and sharing a table
-- would leave half the columns null on every row.
CREATE TABLE IF NOT EXISTS "PanoramaHotspot" (
  "id"          SERIAL PRIMARY KEY,
  "panoramaId"  INTEGER NOT NULL,
  "yaw"         DOUBLE PRECISION NOT NULL,
  "pitch"       DOUBLE PRECISION NOT NULL,
  "name"        TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "roomType"    TEXT NOT NULL DEFAULT 'other',
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "PanoramaHotspot_panoramaId_idx" ON "PanoramaHotspot"("panoramaId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'PanoramaHotspot_panoramaId_fkey'
  ) THEN
    ALTER TABLE "PanoramaHotspot"
      ADD CONSTRAINT "PanoramaHotspot_panoramaId_fkey"
      FOREIGN KEY ("panoramaId") REFERENCES "Panorama"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
