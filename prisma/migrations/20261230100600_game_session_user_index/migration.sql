-- A profile counts the player's solo games, and "GameSession" had no index by player: every open profile read the whole table.
CREATE INDEX IF NOT EXISTS "GameSession_userId_completedAt_idx" ON "GameSession" ("userId", "completedAt");
