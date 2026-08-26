# Design assets — handoff

**Read this if you are a Claude session running locally with the Górka Guesser
design assets on disk.** It is self-contained; you do not need any prior
conversation.

> **Status (2026-08-26): mostly done.** All 105 icons and 36 of the 37
> `lib/ggAssets.ts` entries listed below are committed and `pending` has been
> removed from them. The user's asset dump (`Downloads/uploads`) didn't
> contain proper transparent cutouts for anything, so a few gaps remain:
> - `splotchBlue/Magenta/Gold/Lavender/Mint/Pink` are still `pending` — the
>   dump only had full-bleed spray-paint JPEGs, not the `cut-` transparent
>   underlay cutouts the manifest wants.
> - `sparkleWhite` is still `pending` — only one sparkle asset existed
>   (the black line-art version, now wired to `sparkleBlack`).
> - `butterfly.png`, `balloon.png`, `cd.png`, `sparkle-black.png` are opaque
>   JPEGs with white backgrounds (JPEG has no alpha channel), not die-cut
>   transparent PNGs like the blobs/pins/vs/crosshair. They'll render as
>   white-boxed floaters, not stickers, until someone runs them through
>   background removal.
> - `frame-*.png` (avatar frames, not yet wired into the manifest) may also
>   lack real alpha in the center hole — verify in-browser before wiring them
>   into `UserAvatar.tsx`.
> - `cursor.png` is a single 8-bit placeholder (opaque white bg); the doc's
>   cursor CSS section below still applies if/when a full cursor set shows up.
> - Not mapped at all (no matching source found in the dump): `knot.png`,
>   `bg-b.jpg`, `bg-c.jpg`, `pano-01s.jpg`…`pano-06s.jpg`, `pano-night.jpg`.
>   `bg-a.jpg` also has no confident match.
> See `git log -p -- lib/ggAssets.ts` for the exact mapping from source
> filenames (in the uploads dump) to the committed `public/gg/assets/` names.

---

## What this is

The repo has been redesigned onto a new design system taken from a Claude
Design project:

> https://claude.ai/design/p/4b95fbd3-4ee6-458d-884b-e56d1084b8de

The direction is **Y2K × graffiti × wlepki** — a dark grid-paper wall with
die-cut spray art stuck on top. Sharp edges, hard black borders, cream halo
rings, hard offset shadows, everything rotated a degree or two off square.

The remote session that did the redesign could pull the **fonts** and **37 of
the 105 icons** out of the design project, but the design MCP truncates any
binary over 192 KiB, so the large artwork came back corrupt and was left out.
Everything else is built and working — the art is the only gap.

**Your job: copy the missing files in, then delete one word per file.**

---

## Already committed (do not re-add)

```
public/gg/fonts/     Zupiter.otf  PalameciaTitling.otf  PakenhamRg.otf  Gwibble.ttf
public/gg/icons/     37 PNGs across emoji/ fun/ hexbtn/ nature/ object/ ui/
public/gg/icons/svg/ log-in.svg  log-out.svg  magnifying-glass.svg
public/gg/assets/    star.png
```

---

## How the gap is handled right now

`lib/ggAssets.ts` is the manifest for every piece of art. Each entry looks like:

```ts
coin: A('/gg/assets/coin-gg.png', { fallback: '/gg/icons/ui/ui_coin.png', pending: true }),
blobIdle: A('/gg/assets/blob-idle.png', { pending: true }),
```

- `pending: true` → the file is not in the repo yet.
- With a `fallback`, the app shows that existing asset instead.
- Without one, `ggArt()` returns `null` and `<GGSticker>` renders **nothing** —
  so a missing file is never a broken image.

**The edit you make for each file is: drop it at `path`, then delete
`pending: true,` from that line.** That is the whole integration. No component
changes, no new imports.

Example, after adding `coin-gg.png`:

```ts
coin: A('/gg/assets/coin-gg.png', { fallback: '/gg/icons/ui/ui_coin.png' }),
```

Once an entry has no `fallback` left to fall back on and no `pending`, the real
art is live. You can also drop the now-unused `fallback` in the same edit — it
is only there to cover the pending state.

---

## Step 1 — copy the artwork

Everything goes in **`public/gg/assets/`**, keeping the design project's exact
filenames. Source column = the filename in the design project's `assets/`
folder.

### Brand and currency (have fallbacks — visible upgrade)

| Source file | Manifest key | Where it shows |
|---|---|---|
| `logo.png` | `logo` | Navbar, footer, guest hero, auth pages |
| `gg-mark.jpg` | `logoMark` | Mobile navbar, favicon-scale mark |
| `coin-gg.png` | `coin` | Navbar coin chip, stat tiles, shop, rewards |
| `coin-stack.png` | `coinStack` | Earn page, reward payouts |
| `gem-premium.png` | `gem` | Navbar gem chip, shop, premium items |
| `xp-orb.png` | `xpOrb` | XP ring, level-up toasts |
| `banner-home.jpg` | `bannerHome` | Home hero background |
| `bg-solo.jpg` | `bgSolo` | Solo cover card, guest hero |
| `bg-versus.jpg` | `bgVersus` | Versus cover card, lobby |
| `graph-bg.jpg` | `graphBg` | Ad slot frame, sketch panels |

### Stickers (decorative — currently absent)

| Source file | Manifest key | Where it shows |
|---|---|---|
| `butterfly.png` | `butterfly` | Home hero, floating |
| `balloon.png` | `balloon` | Guest hero, floating |
| `cd.png` | `cd` | Guest hero, floating |
| `sparkle-white.png` | `sparkleWhite` | Hero accents (dark scheme) |
| `sparkle-black.png` | `sparkleBlack` | Hero accents (light scheme) |
| `vs.png` | `vs` | Versus cover card, lobby divider |
| `crosshair.png` | `crosshair` | Game round HUD |

### Blob mascots (decorative)

`blob-idle.png` · `blob-laughing.png` · `blob-celebrate.png` · `blob-sad.png` ·
`blob-thinking.png` · `blob-shocked.png` · `blob-ghost.png` · `blob-money.png` ·
`blob-broken.png` · `blob-sleeping.png` · `blob-nervous.png` · `blob-cool.png`

Manifest keys are the camelCase form: `blobIdle`, `blobLaughing`, …

### Spray splotches (decorative underlays)

`cut-splotch-blue.png` · `cut-splotch-magenta.png` · `cut-splotch-gold.png` ·
`cut-splotch-lavender.png` · `cut-splotch-mint.png` · `cut-splotch-pink.png`

Keys: `splotchBlue`, `splotchMagenta`, `splotchGold`, `splotchLavender`,
`splotchMint`, `splotchPink`. The `cut-` prefixed versions are the
background-removed cutouts — those are the ones the design uses as underlays
behind buttons and cards.

### Pins, stamps, empty states

| Source file | Manifest key |
|---|---|
| `pin-you.png` | `pinYou` |
| `pin-target.png` | `pinTarget` |
| `pin-rival.png` | `pinRival` |
| `win-stamp.png` | `winStamp` |
| `lose-stamp.png` | `loseStamp` |
| `empty-bag.png` | `emptyBag` |
| `empty-nores.png` | `emptyNoResults` |
| `empty-404.png` | `empty404` |

### Not yet wired into the manifest

These exist in the design project and are worth committing to
`public/gg/assets/` so they are ready, but nothing references them yet — add
manifest entries as the screens that need them get built:

- Avatars `av-01.png` … `av-06.png`
- Avatar frames `frame-chrome.png` `frame-flowers.png` `frame-graffiti.png`
  `frame-pixel.png` `frame-spikes.png` `frame-tape.png`
- Ranks `rank-1.png` … `rank-6.png`
- Badges `badge-basement.png` `badge-floors.png` `badge-night-owl.png`
  `badge-rooftop.png` `badge-rounds.png` `badge-sniper.png` `badge-streak.png`
- Backgrounds `bg-a.jpg` `bg-b.jpg` `bg-c.jpg`, `floor-1.jpg` … `floor-5.jpg`,
  `pano-01s.jpg` … `pano-06s.jpg`, `pano-night.jpg`
- Banners `banner-spray.png` `banner-urban.png` `banner-y2k.png`
- Cursors `cursor.png` `cursor-24.png` `cursor-32.png` `cursor-lite.png`
  `cursor-lite-32.png` `cursor-pink.png` `cursor-pink-32.png`
- Video loops `vid-chrome.mp4` `vid-flame.mp4` `vid-foil.mp4` `vid-grid.mp4`
  `vid-night.mp4` `vid-spray.mp4`
- Odds and ends: `stamp-hot.png` `stamp-new.png` `stamp-sold.png`
  `flipphone.png` `lollipop.png` `planet-black.png` `planet-white.png`
  `knot.png` `hand.png` `smiley-red.png` `pixel-heart.png` `checker-heart.png`
  `flower-spray.png` `gorka-chrome.png` `clash-boom.png` `paper-teal.png`
  `title-about.png` `title-rules.png`

**Note on cursors.** `globals.css` does not set a custom cursor yet. If you want
the design's pointer, add to the `@layer base` block:

```css
body { cursor: url('/gg/assets/cursor-lite-32.png') 2 1, auto; }
.dark body { cursor: url('/gg/assets/cursor-lite-32.png') 2 1, auto; }
```

(the design uses `cursor-lite-32.png` on dark and `cursor-24.png` on light).

---

## Step 2 — fill in the icon set

37 of the 105 icons are committed. The other **68** go under
`public/gg/icons/<group>/` with the filename pattern `<group>_<name>.png` —
e.g. `public/gg/icons/nature/nature_moon.png`.

**Missing:**

- `emoji/` (14): bird, cat, dog, fish, footprint, heart, ladybug, mustache,
  peace-hand, robot, skull, thumbs-up, ufo, wink
- `fun/` (16): arrow, balloon, burger, cake, chart, checkmark, chess-pawn,
  cross, flag, hourglass, ice-cream, paintbrush, palette, puzzle, rocket,
  treasure-chest
- `nature/` (16): cloud, compass, flower, globe, leaf, lightning, moon, planet,
  rainbow, shooting-star, snowflake, sun, tree, water-drop, wave, wind
- `object/` (19): backpack, battery, book, coffee-mug, coin, credit-card, hat,
  key, lock, magnet, pizza, plug, ruler, scissors, sneaker, sunglasses,
  trash-can, umbrella, wallet
- `ui/` (2): bubble-alert, bubble-no-tools
- `logo/` (1): `logo/logo_gorka-guesser-logo.png`

`hexbtn/` is complete (all 8).

Icons need no manifest edit — `ggIcon('nature', 'moon')` builds the path
directly, so dropping the file in is enough.

---

## Step 3 — verify

```bash
npm install
npx tsc --noEmit
npm run lint
npm run build
```

Then run the app and walk these routes, checking both colour schemes with the
theme toggle in the navbar:

- `/` and `/home` — hero, XP ring, stat tiles, SOLO/VERSUS cover cards
- `/game` — round HUD, floor map, round result
- `/versus` — room browser, lobby, podium
- `/shop` and `/level-rewards` — item grid, 50-tier battle pass
- `/profile` and `/leaderboard` — banner, avatar frames, rank list
- `/login`, `/register` — split-panel hero

Open DevTools and confirm there are **no 404s on `/gg/…`**. A 404 means a file
landed at the wrong path or a `pending` was removed before the file was added.

---

## Licensing — please check before launch

The four brand fonts are committed under `public/gg/fonts/`:

| Font | Role | Licence |
|---|---|---|
| Zupiter | Display / headlines | **CC0** — confirmed in the font's own metadata, safe to embed |
| Palamecia Titling | Numerals, stat values | Typodermic — folder ships a **Desktop EULA** |
| Pakenham Rg | UI labels, body | Typodermic — folder ships a **Desktop EULA** |
| Gwibble | Handwritten accents | Not verified |

Typodermic's *desktop* licence generally does **not** cover `@font-face` web
embedding, and Palamecia and Pakenham carry most of the interface. This needs
confirming with Typodermic (or buying a webfont licence) before this ships to
production.

If the licence does not permit web use, the fallback is already wired: both
faces list Space Grotesk / Space Mono after them in `app/globals.css`
(`--font-num`, `--font-ui`), and both are OFL and already self-hosted. Removing
the two `localFont` blocks from `app/layout.tsx` and the corresponding entries
from `--font-num` / `--font-ui` is a clean two-file change.

---

## Where things live

| File | What it does |
|---|---|
| `lib/ggAssets.ts` | Art manifest — the only file you edit |
| `app/globals.css` | Design tokens, both colour schemes, keyframes, `gg-*` utilities |
| `app/layout.tsx` | Font loading (`next/font`), theme provider |
| `components/gg/` | Design-system primitives (surface, button, chip, stat, sticker…) |
| `components/ThemeProvider.tsx` | next-themes wrapper |

Do **not** restyle `lib/profileThemes.ts`, the frame gradients in
`components/UserAvatar.tsx`, `components/TitleBadge.tsx`, or the
`.theme-zloty-anim` / `.gg-bg-*` rules at the bottom of `globals.css` — those
are cosmetics players have bought and must keep their current appearance.
