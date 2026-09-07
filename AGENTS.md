<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Prisma in this repo

Migrations under `prisma/migrations/` are hand-authored SQL and applied at boot
with `prisma migrate deploy`. **Never run `prisma migrate dev`** (or `db push`) —
there is schema drift between `schema.prisma` and the live database, and the
generator would fold it into your migration. Write the SQL yourself, in a new
folder that sorts after the last one, and prefer `IF NOT EXISTS` so the file is a
no-op where the change already landed.

The Prisma client is generated to `lib/generated/prisma`, so every import is
`from '@/lib/generated/prisma/client'` — never `@prisma/client`. Use the shared
singleton: `import { prisma } from '@/lib/prisma'`.

# Cosmetics: every effect gets its own subject

**A new cosmetic must look like the thing it is named after.** The frames used
to be one object in twenty hues — a spinning gradient ring, plus a scatter of
identical round white dots on a few of them — so a solar frame and a void frame
were the same picture twice. That is the mistake to avoid. A solar frame throws
tapered rays, a frost frame grows crystal shards, a void frame pulls tendrils
inward, a phoenix beats wings. If two effects would read the same at a glance,
one of them is not finished.

Do NOT reach for orbiting dots, glowing balls, or a recoloured copy of an
existing effect. Give the new cosmetic a shape nothing else on the roster has.

## Where each kind lives

| Cosmetic | Add it here | Also needs |
|---|---|---|
| Avatar frame | `FRAMES` in `components/avatarFrames.tsx` | a `DecorKind` renderer in the same file, and its `gg-fx-*` keyframes in `app/globals.css` |
| Profile theme | `THEMES` in `lib/profileThemes.ts` | a matching `gg-bg-*` class in `app/globals.css` — the still `backgroundStyle` is the swatch, the class is what the profile mounts, and the two must paint the same thing |
| Title | `prisma/seedTitles.ts` or the season seed | a `titleEffect` `components/TitleBadge.tsx` renders |
| Font | `prisma/shopSeed.ts` | an entry in `lib/shopFonts.ts` |

Frame decor is SVG on a 150×150 viewBox with the avatar as the circle at
(75, 75) r = 50, so one set of numbers works at every size. Animate it with CSS
classes only, never from JavaScript: `prefers-reduced-motion` and the in-app
"mniej ruchu" switch both work by collapsing CSS animations, and an effect
driven from a rAF loop silently ignores both.

## Putting a cosmetic on the battle pass

`prisma/seedSummerRewards.ts` owns the season track (100 levels; `TRACK_LENGTH`
there and `MAX_TIER` in `app/(app)/level-rewards/page.tsx` must agree). The seed
is idempotent and matches rows by `requiredLevel` so claim history survives a
re-run — keep it that way, and retire rows with `retireReward` rather than
deleting them. Frames, themes and titles listed there are created as shop items
too, so they are buyable as well as earnable; boosts, chests, fonts and unlocks
are looked up by `ShopItem.name` and skipped with a warning if missing.
