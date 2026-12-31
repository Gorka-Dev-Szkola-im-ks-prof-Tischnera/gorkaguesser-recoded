-- The first month with a winner is January 2027.
--
-- The month's board fills up from this update on. For December 2026 it only
-- knows the solo games (a versus match from before has no date), so its first
-- place could be the wrong player, and lib/monthly.ts would tell them that they
-- won. A result without a winner closes the month for good. Idempotent.
INSERT INTO "MonthlyResult" ("month") VALUES ('2026-12') ON CONFLICT ("month") DO NOTHING;
