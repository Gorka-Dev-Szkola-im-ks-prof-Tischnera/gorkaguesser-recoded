-- Eksploruj: walkable connections between 360s, authored in /admin/lern-map
-- ("Połączenia"). Until now the walk arrows were the nearest few panoramas by
-- straight-line distance, which happily pointed through walls. A row here is
-- one edge of the walk graph; panoramas without any row keep the automatic
-- arrows (lib/panoramaLinks.ts autoNeighbours, which now respects walls too).
--
--   kind           'walk' | 'stairs_up' | 'stairs_down' | 'door', checked in
--                  code like every other closed vocabulary in this schema
--   label          Polish text under the arrow in "from", e.g. "Sala 12"
--   labelBack      the same for the arrow back, in "to" (bidirectional only)
--   yaw, pitch     manual arrow position inside "from", radians; null means
--                  computed from the plan bearing and the panorama's northYaw
--   yawBack, pitchBack   the same for the arrow back, inside "to"
--   forceReason    set when an admin kept a walk or door link whose straight
--                  line crosses a wall on the plan; null for a clean link
--   createdById    no foreign key, like Notification.actorId: removing an
--                  admin account must not touch the map
--
-- Room ids are positional (they change when the plan is re-traced), so
-- nothing here stores one: the coordinates live on Panorama.
--
-- Idempotent: every statement is a no-op where it already ran.

CREATE TABLE IF NOT EXISTS "PanoramaLink" (
  "id"            SERIAL PRIMARY KEY,
  "fromId"        INTEGER NOT NULL,
  "toId"          INTEGER NOT NULL,
  "kind"          TEXT NOT NULL DEFAULT 'walk',
  "label"         TEXT NOT NULL DEFAULT '',
  "labelBack"     TEXT NOT NULL DEFAULT '',
  "yaw"           DOUBLE PRECISION,
  "pitch"         DOUBLE PRECISION,
  "yawBack"       DOUBLE PRECISION,
  "pitchBack"     DOUBLE PRECISION,
  "bidirectional" BOOLEAN NOT NULL DEFAULT true,
  "forceReason"   TEXT,
  "createdById"   INTEGER,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "PanoramaLink_fromId_toId_key" ON "PanoramaLink"("fromId", "toId");
CREATE INDEX IF NOT EXISTS "PanoramaLink_toId_idx" ON "PanoramaLink"("toId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PanoramaLink_fromId_fkey') THEN
    ALTER TABLE "PanoramaLink"
      ADD CONSTRAINT "PanoramaLink_fromId_fkey"
      FOREIGN KEY ("fromId") REFERENCES "Panorama"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PanoramaLink_toId_fkey') THEN
    ALTER TABLE "PanoramaLink"
      ADD CONSTRAINT "PanoramaLink_toId_fkey"
      FOREIGN KEY ("toId") REFERENCES "Panorama"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  -- A link from a panorama to itself is never a step anywhere.
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PanoramaLink_not_self') THEN
    ALTER TABLE "PanoramaLink" ADD CONSTRAINT "PanoramaLink_not_self" CHECK ("fromId" <> "toId");
  END IF;
END $$;
