-- Eksploruj / lern-map -- named areas on the floor plan.
--
-- Hand-authored; `prisma migrate dev` is not used here (AGENTS.md).
--
-- Two shape decisions recorded next to the DDL:
--
--   * Areas are CIRCLES (centre + radius), not polygons. Polygon drawing needs
--     vertex editing, self-intersection handling and an undo stack, and is
--     close to unusable with a thumb -- which is how an admin will actually map
--     a room, standing in it with a phone.
--   * The guided tour is `orderIndex` on this table, not a Tour/TourStop pair.
--     A separate tour model would be a second data model AND a second
--     content-writing job for the same set of places.
--
-- This ships EMPTY. The machinery is here; the ~30 Polish descriptions are a
-- writing task, and /lern-map has an honest empty state until they exist.

CREATE TABLE IF NOT EXISTS "MapArea" (
  "id"          SERIAL       NOT NULL,
  "building"    TEXT         NOT NULL DEFAULT 'WF-1',
  "floor"       INTEGER      NOT NULL,
  "x"           DOUBLE PRECISION NOT NULL,
  "y"           DOUBLE PRECISION NOT NULL,
  "radius"      DOUBLE PRECISION NOT NULL DEFAULT 60,
  "name"        TEXT         NOT NULL,
  "description" TEXT         NOT NULL DEFAULT '',
  "roomType"    TEXT         NOT NULL DEFAULT 'other',
  "orderIndex"  INTEGER      NOT NULL DEFAULT 0,
  "isPublished" BOOLEAN      NOT NULL DEFAULT false,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "MapArea_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "MapArea_building_floor_idx"        ON "MapArea"("building", "floor");
CREATE INDEX IF NOT EXISTS "MapArea_isPublished_orderIndex_idx" ON "MapArea"("isPublished", "orderIndex");
