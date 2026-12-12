-- Phase 7 · contact categories (agent B, GorkaAPI login and contact).
--
-- Hand-authored, like every migration here: `prisma migrate dev` is not used in
-- this repo (see AGENTS.md). Guarded, so the file is a no-op wherever the
-- column already exists.
--
--   * ContactThread gets `category`: what the ticket is about, picked from the
--     chips on /contact (and prefilled from `?kategoria=`, which is how the
--     GorkaAPI /pomoc wizard files account tickets). The values are the slugs
--     in app/(app)/contact/categories.ts: konto, blad, pomysl, gracz, inne.
--     Plain TEXT rather than an enum, so adding a category later is a code
--     change and not a migration. Existing threads become 'inne'.

ALTER TABLE "ContactThread" ADD COLUMN IF NOT EXISTS "category" TEXT NOT NULL DEFAULT 'inne';
