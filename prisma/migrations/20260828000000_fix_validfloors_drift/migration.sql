-- AddColumn: validFloors — JSON array of floors accepted as a correct guess.
-- Present in schema.prisma and read by the game, but never added by a migration
-- (it reached production via db push), so a DB built from migrations lacked it.
ALTER TABLE "Panorama" ADD COLUMN IF NOT EXISTS "validFloors" TEXT NOT NULL DEFAULT '[]';
