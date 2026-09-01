-- Verified Discord linkage, for the Gorek bot.
--
-- Hand-authored, like every migration here: `prisma migrate dev` is not used in
-- this repo (see AGENTS.md). Guarded throughout so it is safe to re-run and safe
-- against a database that already drifted.
--
-- Design notes worth keeping next to the DDL:
--   * `User.discord` already exists and stays exactly what it was: a free-text
--     vanity handle the player types into their profile, unverified and not
--     unique. `discordId` is the opposite -- a snowflake the bot proved, so it
--     carries the unique index. Folding the two together would have meant either
--     trusting typed input or destroying profile data on the first link.
--   * The unique index is partial by nature in Postgres: NULLs do not collide,
--     so every unlinked account keeps a NULL and only real links are policed.
--   * DiscordLinkRequest stores the SHA-256 of the token, never the token. The
--     plaintext lives only in the URL the bot hands the player, so a read of
--     this table cannot be turned into a link hijack.
--   * `userId` is null until the player approves. A consumed row is kept rather
--     than deleted so a double-click on the consent button is a no-op instead of
--     a fresh, unconsumed request.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "discordId"       TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "discordTag"      TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "discordLinkedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "User_discordId_key" ON "User"("discordId");

-- The bot's streak ladder is `WHERE streakLastDay IN (today, yesterday) ORDER BY
-- dailyStreak DESC` -- which is displayStreak() != 0 expressed in SQL, so a run
-- that died in March never reaches the board. Neither column was indexed,
-- because until now nothing ever ranked by the streak.
CREATE INDEX IF NOT EXISTS "User_streakLastDay_dailyStreak_idx"
  ON "User"("streakLastDay", "dailyStreak");

CREATE TABLE IF NOT EXISTS "DiscordLinkRequest" (
  "id"         SERIAL       NOT NULL,
  "tokenHash"  TEXT         NOT NULL,
  "discordId"  TEXT         NOT NULL,
  "discordTag" TEXT         NOT NULL DEFAULT '',
  "userId"     INTEGER,
  "consumedAt" TIMESTAMP(3),
  "expiresAt"  TIMESTAMP(3) NOT NULL,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "DiscordLinkRequest_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "DiscordLinkRequest_tokenHash_key" ON "DiscordLinkRequest"("tokenHash");
CREATE INDEX        IF NOT EXISTS "DiscordLinkRequest_expiresAt_idx" ON "DiscordLinkRequest"("expiresAt");
CREATE INDEX        IF NOT EXISTS "DiscordLinkRequest_discordId_idx" ON "DiscordLinkRequest"("discordId");

DO $$ BEGIN
  ALTER TABLE "DiscordLinkRequest"
    ADD CONSTRAINT "DiscordLinkRequest_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
