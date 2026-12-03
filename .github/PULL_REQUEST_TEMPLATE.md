## What changes

<!-- One or two sentences. Link the issue: "Closes #123". -->

## How to check it

<!-- Steps a reviewer can follow on a local copy. -->

## Screenshots

<!-- Required for anything visible in the UI. Before and after if possible. -->

## Checklist

- [ ] `npx tsc --noEmit` passes
- [ ] `npm run lint` shows no new problems in the files I changed
- [ ] `npm run build` passes
- [ ] Database change: a new hand-written folder in `prisma/migrations/` (with `IF NOT EXISTS` where possible) and a matching `schema.prisma`; no `prisma migrate dev` or `db push`
- [ ] Prisma imports use `@/lib/generated/prisma/client` and `@/lib/prisma`
- [ ] Anything that grants coins, gems, XP or rating takes its values from the server and is safe against parallel requests
- [ ] No secrets, `.env` files or personal data committed
- [ ] New player-facing text is in Polish
