-- Eksploruj: which way the five panoramas around the canteen face.
--
-- "northYaw" is the yaw, in radians, that looks at the top of the floor plan.
-- A 360 that has it lays its walk arrows on the floor; one without it falls
-- back to a plain list. Nothing in the app set it until now.
--
-- Panorama 27 comes from a screenshot of it taken beside the plan, with the
-- view facing plan-up: the canteen (Bistro) to the left and the psychologist's
-- office to the right. That view was matched against the photo itself, then
-- squared to the walls the photo shows, which are drawn axis-aligned on the
-- plan. Its neighbours were set the same way, each from something whose place
-- on the plan is known:
--
--   26   the corridor east of 27: the glass doors back towards the canteen
--   28   in the Bistro: the doorway out to 27, windows on the west wall
--   29   in the Bistro: as 28, and its photo matches 28's to within a degree
--   30   at the foot of the oval stairwell: the exit door to the south
--
-- Matched on the file rather than the id, and only where nothing is set yet,
-- so an admin's own calibration is never overwritten and a database these
-- files were never seeded into is left alone. Any of them can be corrected
-- from the sphere with "Kierunek".

UPDATE "Panorama" SET "northYaw" = 6.1313 WHERE "panoramaPath" = '/panoramas/pano_26.jpg' AND "northYaw" IS NULL;
UPDATE "Panorama" SET "northYaw" = 4.5117 WHERE "panoramaPath" = '/panoramas/pano_27.jpg' AND "northYaw" IS NULL;
UPDATE "Panorama" SET "northYaw" = 0.5917 WHERE "panoramaPath" = '/panoramas/pano_28.jpg' AND "northYaw" IS NULL;
UPDATE "Panorama" SET "northYaw" = 0.3560 WHERE "panoramaPath" = '/panoramas/pano_29.jpg' AND "northYaw" IS NULL;
UPDATE "Panorama" SET "northYaw" = 0.0017 WHERE "panoramaPath" = '/panoramas/pano_30.jpg' AND "northYaw" IS NULL;
