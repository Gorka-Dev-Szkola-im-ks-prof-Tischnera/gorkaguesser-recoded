-- E-mail addresses: lowercase what is stored, index what is looked up.
--
-- Hand-authored; `prisma migrate dev` is not used in this repo (AGENTS.md).
-- Both statements are no-ops on a second run.
--
-- "User"."email" sits behind a case-sensitive unique index, and until now
-- nothing lowercased the address on the way in: rows imported from the legacy
-- site kept whatever the player typed, and /register stored the field as
-- submitted. Every lookup lowercased its input first, so an account stored as
-- `Jan.Kowalski@gmail.com` could never be found by "forgot password" or the
-- verification-code screen, and the reset mail silently never went out.
--
-- Lookups now go through lib/emailLookup.ts, which compares lower("email"),
-- so this backfill is not what makes them work. It is here so the column
-- finally means what every caller assumed it meant, and it skips any row
-- whose lowercased address would collide with another row's, because that
-- would trip the unique index and stop the deploy. Such pairs, if any exist,
-- keep their spelling and are still found by the case-insensitive lookup,
-- which picks the older of the two.

UPDATE "User" u
   SET "email" = lower(u."email")
 WHERE u."email" <> lower(u."email")
   AND NOT EXISTS (
     SELECT 1 FROM "User" o
      WHERE o."id" <> u."id"
        AND lower(o."email") = lower(u."email")
   );

-- The lookup's first query is `WHERE lower("email") = $1`; without this it is
-- a sequential scan of the whole table on every forgot-password, verify-code
-- and registration request.
CREATE INDEX IF NOT EXISTS "User_email_lower_idx" ON "User" (lower("email"));
