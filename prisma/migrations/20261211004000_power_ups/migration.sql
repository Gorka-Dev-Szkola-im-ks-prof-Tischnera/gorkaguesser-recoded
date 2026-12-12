-- Versus power-ups: the account's own switch (Ustawienia, "Power-upy w grach
-- online"). On by default; false hides the tray and stops earning.
-- Idempotent: a no-op where the column already exists.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "powerUpsEnabled" BOOLEAN NOT NULL DEFAULT true;
