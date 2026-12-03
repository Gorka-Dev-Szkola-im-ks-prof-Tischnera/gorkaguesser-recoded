# Contributing to GórkaGuesser

Thanks for helping. This is a school project run by
[Górka Dev](https://github.com/Gorka-Dev-Szkola-im-ks-prof-Tischnera), so
students who join later can pick up where others left off. Code, comments and
commit messages are in English. Text players see in the game is in Polish.

## Setup

Follow [Run it locally](README.md#run-it-locally) in the README. In short:
Node.js 20.19+, a PostgreSQL database, `.env.local` and `.env` copied from
`.env.example`, then `npx prisma migrate deploy`, the seeds and `npm run dev`.

Never commit `.env`, `.env.local` or any real key. `.gitignore` already ignores
every `.env*` file except `.env.example`.

## Branches and pull requests

1. Open an issue first for anything bigger than a small fix, so nobody does the same work twice.
2. Branch from `master`: `fix/short-description`, `feat/short-description` or `docs/short-description`.
3. Keep one change per pull request. Small PRs get reviewed faster.
4. Fill in the PR template. Add a screenshot or a short clip for anything visible in the UI.
5. Commit messages start with a type: `fix:`, `feat:`, `docs:`, `refactor:`, `chore:`.

## Checks

There are no automated tests and no CI yet, so run these yourself before you
open a PR:

```bash
npx tsc --noEmit
npm run lint
npm run build
```

`npm run lint` already reports some problems. Do not add new ones in the files
you touch. If you add a pure function (scoring, levels, prices, chest rolls),
a test runner and the first tests would be a welcome PR of its own.

## Rules specific to this repo

Read [AGENTS.md](AGENTS.md). The short version:

- **Database changes** are hand-written SQL. Add a new folder under
  `prisma/migrations/` whose name sorts after the last one, write the SQL
  yourself, prefer `IF NOT EXISTS`, and update `prisma/schema.prisma` to match.
  Never run `prisma migrate dev` or `prisma db push`: the schema and the live
  database have drifted, and those commands would fold the drift into your
  migration. Migrations are applied with `prisma migrate deploy`.
- **Prisma imports** come from `@/lib/generated/prisma/client`, never
  `@prisma/client`. Use the shared client: `import { prisma } from '@/lib/prisma'`.
- **Next.js 16** differs from older versions. Check `node_modules/next/dist/docs/`
  before using an API you remember from Next 13 to 15. Middleware lives in `proxy.ts`.
- **Anything that grants coins, gems, XP or rating** takes its values from the
  server and guards the write against parallel requests. See the notes in
  [SECURITY.md](SECURITY.md).
- **Socket.io handlers** use `socket.data.userId` and `socket.data.username`,
  never a name sent by the client.

## Adding things

| What | Where | Notes |
|---|---|---|
| Panorama | `/admin`, tab **Dodaj panoramę** | Needs the `R2_*` variables. Coordinates are pixels on the 2000×2000 plan |
| Floor plan | `public/maps/gg_floor_N.png` and `FLOOR_MAP_IMAGES` in `lib/constants.ts` | 2000×2000 px, 25 px = 1 m |
| Avatar frame | `FRAMES` in `components/avatarFrames.tsx` | A `DecorKind` renderer plus `gg-fx-*` keyframes in `app/globals.css` |
| Profile theme | `THEMES` in `lib/profileThemes.ts` | A matching `gg-bg-*` class in `app/globals.css` |
| Title | `prisma/seedTitles.ts` | A `titleEffect` that `components/TitleBadge.tsx` renders |
| Font | `prisma/shopSeed.ts` | An entry in `lib/shopFonts.ts` |
| Season pass reward | `prisma/seedSummerRewards.ts` | Keep the seed idempotent; retire rows with `retireReward`, never delete |

A new cosmetic must look like the thing it is named after. No recoloured copies
of an existing effect and no orbiting dots: give it a shape nothing else on the
roster has. Animate it with CSS classes only, so `prefers-reduced-motion` and
the in-app "mniej ruchu" switch can turn it off.

## Assets

Logos, the mascot and other brand art follow `public/branding/LICENSE.txt`,
not the MIT licence of the code. Only add images you made yourself or that you
are allowed to publish. Do not add photos of real people without their consent.

## Security

Found a vulnerability? Do not open an issue. Report it privately as described
in [SECURITY.md](SECURITY.md).
