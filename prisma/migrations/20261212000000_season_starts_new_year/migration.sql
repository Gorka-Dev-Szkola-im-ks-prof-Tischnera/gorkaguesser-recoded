-- Season "Plan lekcji" starts on 1 January 2027 instead of 4 January. Data only.
--
-- The switch is midnight in Warsaw (UTC+1 in winter): 2026-12-31 23:00 UTC.
-- Season dates are TIMESTAMP(3) without a zone and Prisma reads them as UTC,
-- so the literals below are UTC wall times and compare with the stored values
-- exactly, whatever the session time zone is.
--
-- The old boundary can be stored two ways:
--   * '2027-01-03 23:00:00': written by the seeds (prisma/seedSummerRewards.ts
--     and prisma/seedSeasonPlanLekcji.ts used 2027-01-04T00:00:00+01:00);
--   * '2027-01-04 00:00:00': the literal of migration
--     20261211003000_season_plan_lekcji, for a 2026-2027 row the seed never
--     refreshed.
-- Only a row that still holds one of them moves, so this is a no-op where the
-- dates already changed, and it never undoes the admin season reset (which
-- pulls a season forward to "now") or touches another season. The "Plan
-- lekcji" row only exists once its seed ran; without it the seed creates it
-- with the new date. Both seeds carry the same dates as this file, so a
-- re-seed agrees with it. The end of "Plan lekcji" (2027-06-25) stays.

-- 2026/2027 ends at the new boundary, while it is not archived (the seed's
-- ensureSeason() moves an end under the same rule).
UPDATE "Season"
SET "endsAt" = TIMESTAMP '2026-12-31 23:00:00'
WHERE "key" = '2026-2027'
  AND "endedAt" IS NULL
  AND "endsAt" IN (TIMESTAMP '2027-01-03 23:00:00', TIMESTAMP '2027-01-04 00:00:00');

-- "Plan lekcji" starts at the same instant. startedAt mirrors startsAt for a
-- season that has not been pulled forward (ensureSeason() writes both).
UPDATE "Season"
SET "startsAt" = TIMESTAMP '2026-12-31 23:00:00'
WHERE "key" = 'plan-lekcji'
  AND "startsAt" IN (TIMESTAMP '2027-01-03 23:00:00', TIMESTAMP '2027-01-04 00:00:00');

UPDATE "Season"
SET "startedAt" = TIMESTAMP '2026-12-31 23:00:00'
WHERE "key" = 'plan-lekcji'
  AND "startedAt" IN (TIMESTAMP '2027-01-03 23:00:00', TIMESTAMP '2027-01-04 00:00:00');
