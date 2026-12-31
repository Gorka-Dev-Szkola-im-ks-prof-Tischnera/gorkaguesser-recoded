-- Popups of the day on the play screen (lib/popups.ts, admin tab "popupy").
--
-- At most three a day per player, from the top of the list, skipping the ones
-- that do not fit (somebody in a class is never told to join one). Closing
-- them ends it for the day ("popupsSeenDay", a UTC day key). "Nie pokazuj,
-- dopóki nie wyjdą nowe" stores the moment ("popupsMutedAt"), and anything
-- published later still shows. Idempotent.
CREATE TABLE IF NOT EXISTS "Popup" (
  "id"          SERIAL       NOT NULL,
  "key"         TEXT,
  "icon"        TEXT         NOT NULL,
  "title"       TEXT         NOT NULL,
  "body"        TEXT         NOT NULL,
  "audience"    TEXT         NOT NULL DEFAULT 'all',
  "target"      TEXT         NOT NULL,
  "position"    INTEGER      NOT NULL DEFAULT 0,
  "active"      BOOLEAN      NOT NULL DEFAULT true,
  "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "views"       INTEGER      NOT NULL DEFAULT 0,
  "opens"       INTEGER      NOT NULL DEFAULT 0,
  "createdById" INTEGER,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Popup_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Popup_key_key" ON "Popup" ("key");
CREATE INDEX IF NOT EXISTS "Popup_active_position_idx" ON "Popup" ("active", "position");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Popup_audience_check') THEN
    ALTER TABLE "Popup" ADD CONSTRAINT "Popup_audience_check"
      CHECK ("audience" IN ('all', 'no_class', 'few_friends', 'no_school', 'new_players'));
  END IF;
END $$;

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "popupsSeenDay" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "popupsMutedAt" TIMESTAMP(3);

-- The three from the design plus the school account, so the first day is not
-- empty. An admin edits, reorders and switches them off in the panel; a
-- re-run never brings back or overwrites one.
INSERT INTO "Popup" ("key", "icon", "title", "body", "audience", "target", "position") VALUES
  ('class', 'class', 'Dołącz do klasy', 'Wybierz swoją, a każda Twoja gra da jej punkty.', 'no_class', '/klasy', 1),
  ('coin', 'coin', 'GorkaCoin', 'Prawdziwa moneta do ręki, odbierasz w szkole. Jest ich tylko 100, po jednej na osobę.', 'all', '/shop?moneta=1', 2),
  ('crew', 'crew', 'Ściągnij ekipę', 'Za każdą osobę, która pogra, oboje dostajecie 50 monet i 10 gemów.', 'few_friends', '/znajomi', 3),
  ('school', 'star', 'Połącz szkolne konto', 'Jedno kliknięcie w ustawieniach i logujesz się kontem szkolnym.', 'no_school', '/profile?tab=ustawienia', 4)
ON CONFLICT ("key") DO NOTHING;
