-- An account may have no e-mail address.
--
-- Hand-authored; `prisma migrate dev` is not used in this repo (AGENTS.md).
-- A no-op where the column is already nullable.
--
-- A student who made their GorkaAPI account through Librus has no address at
-- all, so /userinfo carries no `email` for them. "No address" is stored as
-- NULL: an empty string would be taken by the first such student, because
-- "User_email_key" is unique, and a made-up address would get real mail.
-- NULLs never collide in a unique index, so that index stays as it is and two
-- accounts still cannot share an address. lower("email") is NULL for these
-- rows, so no lookup in lib/emailLookup.ts can find them.
--
-- "GorkaApiLink"."email" keeps its '' default. It is a copy of what the
-- provider said, like the username and the display name next to it, and
-- nothing looks anybody up by it.

ALTER TABLE "User" ALTER COLUMN "email" DROP NOT NULL;
