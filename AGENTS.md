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
| Avatar frame | `FRAMES` in `components/avatarFrames.tsx` | a `DecorKind` renderer, and its `gg-fx-*` keyframes. Older frames keep both in `avatarFrames.tsx` and `app/globals.css`; new ones put the renderer in `components/frames/*.tsx`, the keyframes in `components/frames/frames.css`, and the shop label in `components/frames/catalog.ts` |
| Profile theme | `PROFILE_COVERS` in `lib/redesign/profileCovers.ts`, keyed by the shop item's name | `.thb-<id>`, `.tm-<id>` and `.cv-<id>` in `styles/redesign/covers.css` and two pictures in `public/gg/r/covers`. The swatch in the shop is the same component as the profile's own cover, so the two cannot drift apart. How to make one: `docs/design/covers.md` |
| Title | `prisma/seedTitles.ts` or the season seed | a `titleEffect` `components/TitleBadge.tsx` renders |
| Font | `prisma/shopSeed.ts` | an entry in `lib/shopFonts.ts`; a season font also needs its loader in `lib/shopFontFaces.ts` (`SEASON_FONT_VARIABLES` sits on `<html>`) |
| Title tag style | `components/tags/tagStyles.ts` | its CSS in `components/tags/tags.css`; `TitleBadge` renders it, and titles are capped by `TITLE_MAX_CHARS` |
| Nickname style | `lib/nameStyles.ts` | its `gg-name-*` class in `components/names/names.css`, drawn by `components/names/StyledName.tsx` |
| Guess pin | `components/pins/catalog.ts` | its drawing in `components/guessPins.tsx` and motion in `components/pins/pins.css` |
| Chat sticker | `lib/chatStickers.ts` | the art file listed in `CODEX_STICKER_FILES` |

Frame decor is SVG on a 150×150 viewBox with the avatar as the circle at
(75, 75) r = 50, so one set of numbers works at every size. Animate it with CSS
classes only, never from JavaScript: `prefers-reduced-motion` and the in-app
"mniej ruchu" switch both work by collapsing CSS animations, and an effect
driven from a rAF loop silently ignores both.

## Putting a cosmetic on the battle pass

Each season owns its own 100-level track: `LevelReward` rows keyed by
`(season, requiredLevel)`, where `season` is `Season.key`. The live season is
read from the `Season` table by date (`lib/season.ts`, `currentSeason()`), so
never hardcode a season name or date; `SEASON_PREVIEW=<key>` forces one on a
test server. The current track is `prisma/seedSeasonPlanLekcji.ts` (season
"Plan lekcji", `npm run db:seed:season`); the previous one,
`prisma/seedSummerRewards.ts`, stays as season `2026-2027`. The track length is
`SEASON_TRACK_LENGTH` in `lib/seasonPass.ts`, which the seeds and the pass page
both read. The pass unlocks by season points (`User.seasonXp`, earned next to
every XP award), not by the account level.

Both seeds use `prisma/seasonTrack.ts`: `ensureSeason`, `upsertCosmetic` and
`writeTrack`. They are idempotent and write rows in place by
`(season, requiredLevel)`, so claim history survives a re-run; keep it that
way, and retire rows with `retireReward` rather than deleting them. Never touch
another season's rows.

**Season things may be exclusive.** A cosmetic on a track can also be sold while
its season runs (`upsertCosmetic`), priced by rarity, and it comes and goes with
the daily rotation (`lib/shopRotation.ts`). When the season ends it leaves the
shop and the rotation (`ShopItem.seasonKey`, `lib/seasonItems.ts`), unless an
admin keeps it (`keepAfterSeason`). Whoever owns it keeps it and wears it
everywhere, marked "Zdobyto · <season>"; for everybody else it says
"Niedostępne". Only the "Stała oferta" (`ShopItem.isPermanent`, set in
`prisma/shopSeed.ts`) never rotates and never leaves. Boosts, chests, fonts and
unlocks the shop already sells are looked up by `ShopItem.name` and fall back to
currency with a warning if missing.

With a new season the level, the XP, the pass and the season points start from
zero. Coins, gems, items, friends, the class and the all-time statistics stay.

# The look

The interface follows the redesign of January 2027: components in
`components/redesign`, styles in `styles/redesign`, art in `public/gg/r`. Read
`docs/design/design-system.md` before you draw anything. Start a page with
`AppPage`; before adding a new part, look for it in `styles/redesign/pages.css`.

Rules in `styles/redesign` work only inside `.gg` (admin panel: `.adm`): end a
new selector with `:where(.gg, .gg *)` and start new keyframes with `ggr-`.

- Stickers, torn paper, ink outlines, hard shadows. No rounded cards, soft
  shadows, glass or gradients on buttons.
- No mascot. The only logo is the pink one with the crown.
- White icons come from `public/gg/icons` (small copies for the screen are in
  `public/gg/r/icons`), coloured things from the 3D renders in
  `public/gg/r/3d`. Do not redraw them as SVG and do not add an icon library.
- Phone and computer are two layouts. On a computer nothing scrolls the page. On
  a phone check 390 x 664 too: that is what an iPhone leaves under Safari's bars.
- Anything that can be undone happens at once and offers "Cofnij".
- Every effect stops with `prefersReducedMotion()`.
- Sounds are CC0 recordings in `public/gg/r/sfx`, played by `sfx` from
  `lib/redesign/sfx`. No synthesizer, no generated ones. The click under a button
  is automatic; a sound of its own is one line. See `docs/design/sounds.md`.
- Fonts live in this public repository, so every one has to allow redistribution.
- Polish, casual, without the long dash.
