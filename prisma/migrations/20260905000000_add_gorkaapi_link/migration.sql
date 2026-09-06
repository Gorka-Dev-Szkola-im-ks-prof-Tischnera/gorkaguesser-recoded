-- GorkaAPI (school SSO) linkage, plus the plumbing its login needs.
--
-- Hand-authored, like every migration here: `prisma migrate dev` is not used in
-- this repo (see AGENTS.md). Guarded throughout so it is safe to re-run and safe
-- against a database that already drifted.
--
-- Design notes worth keeping next to the DDL:
--   * `User.hasPassword` defaults to TRUE, which is the truth for every row that
--     already exists: they all registered with a password. Only accounts minted
--     by the GorkaAPI login get FALSE. `passwordHash` stays NOT NULL for those
--     rows too, holding a bcrypt of random bytes, so no query and no adapter has
--     to learn about a nullable hash. The flag is what the password provider and
--     the unlink route read, because a bcrypt hash of an unknown secret is
--     indistinguishable from a real one.
--   * GorkaApiLink is its own table rather than six columns on "User". Most
--     accounts are never linked, and a separate table keeps always-null columns
--     out of every user query. `userId` and `sub` are both unique, so neither
--     side of the link can be claimed twice.
--   * The snapshot columns (username, displayName, email, class, role,
--     graduated) are display data refreshed on each login. Nothing authorises
--     off them; `sub` is the only identifier. They exist so the profile page
--     renders a class and a name while GorkaAPI is unreachable.
--   * GorkaApiLoginTicket is the handoff from the OIDC callback to NextAuth:
--     the callback proved the identity but only a credentials `authorize` can
--     mint a session. Like DiscordLinkRequest it stores the SHA-256 of the
--     token, never the token, so a read of this table cannot be turned into a
--     session. `consumedAt` rather than a delete makes the exchange atomic: the
--     consuming UPDATE is the check.
--   * ON DELETE CASCADE on both tables, because a deleted account must take its
--     school identity and any outstanding ticket with it.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "hasPassword" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS "GorkaApiLink" (
  "id"          SERIAL       NOT NULL,
  "userId"      INTEGER      NOT NULL,
  "sub"         TEXT         NOT NULL,
  "username"    TEXT         NOT NULL DEFAULT '',
  "displayName" TEXT         NOT NULL DEFAULT '',
  "email"       TEXT         NOT NULL DEFAULT '',
  "class"       TEXT,
  "role"        TEXT         NOT NULL DEFAULT 'STUDENT',
  "graduated"   BOOLEAN      NOT NULL DEFAULT false,
  "linkedAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastLoginAt" TIMESTAMP(3),

  CONSTRAINT "GorkaApiLink_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "GorkaApiLink_userId_key" ON "GorkaApiLink"("userId");
CREATE UNIQUE INDEX IF NOT EXISTS "GorkaApiLink_sub_key"    ON "GorkaApiLink"("sub");

DO $$ BEGIN
  ALTER TABLE "GorkaApiLink"
    ADD CONSTRAINT "GorkaApiLink_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "GorkaApiLoginTicket" (
  "id"         SERIAL       NOT NULL,
  "tokenHash"  TEXT         NOT NULL,
  "userId"     INTEGER      NOT NULL,
  "expiresAt"  TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "GorkaApiLoginTicket_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "GorkaApiLoginTicket_tokenHash_key" ON "GorkaApiLoginTicket"("tokenHash");
CREATE INDEX        IF NOT EXISTS "GorkaApiLoginTicket_expiresAt_idx" ON "GorkaApiLoginTicket"("expiresAt");

DO $$ BEGIN
  ALTER TABLE "GorkaApiLoginTicket"
    ADD CONSTRAINT "GorkaApiLoginTicket_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
