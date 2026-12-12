# Asset prompts — Górka Guesser

Everything here is written to be generated **on a flat white background** so it
can be keyed out mechanically afterwards. Do not ask a generator for
"transparent background" — it produces checkerboards, halos and grey fringes.
Generate on white, then run the die-cut script.

---

## 0. The current batch: Codex reference sheet and one-command intake

The art the app is waiting for in December 2026 (52 pieces: the 12 chat
stickers, Gorek poses for the new features, notification, power-up and mode
icons, link cards, the "Plan lekcji" key art, puzzle stamps and bot chevrons)
has its own sheet, written to be pasted into Codex as is:

- `docs/design/codex-reference.md`: style block, output rules, one numbered
  prompt per file, grouped in batches, plus the inventory (where each piece is
  used and where it goes).
- `docs/design/codex-reference-board.png`: the style board to attach (rendered
  from `docs/design/codex/board.html` by `node docs/design/codex/render.mjs`).
- `incoming-art/README.md` and `node scripts/intakeArt.mjs [--dry]`: drop the
  renders in `incoming-art/` and one command matches the file names, die-cuts
  with `scripts/diecut.mjs`, adds the white rim, sizes, audits, writes to
  `public/` and flips `delivered: true` for chat stickers. It replaces the
  manual steps in section 5 for anything in that inventory.

The rest of this file stays the reference for the pipeline and for art outside
that inventory.

---

## 1. The pipeline

```bash
# one file
node scripts/diecut.mjs --in raw/Chest.jpeg --out public/gg/assets/chest-x.png

# a whole batch, from a manifest
node scripts/diecut.mjs --manifest scripts/newart.manifest.json

# check committed art for the two failure modes
node scripts/diecut.mjs --audit public/gg/assets
node scripts/diecut.mjs --audit public/gg --recurse     # includes icons/ subdirs

# crop dead transparent margin off art that is already cut
node scripts/diecut.mjs --retrim public/gg/assets/coin-g.png
node scripts/diecut.mjs --retrim public/gg/assets/av-01.png --square
```

`--recurse` matters: without it the audit is a flat `readdirSync`, so pointing it
at `public/gg` returns **zero rows** — which reads exactly like a clean bill of
health. `--square` trims to the artwork and then pads back out to 1:1; use it for
anything displayed through a circular `object-cover` crop (avatars, bot
portraits), where a non-square result would slice the top off a head.

`scripts/diecut.mjs` flood-fills the backdrop inward from the border, so
highlights and light-coloured details **inside** the subject survive. It keys
off the actual sampled backdrop colour (median of the border ring), not a
hardcoded white, because a fair number of "white background" renders come back
on cream. Then it feathers the cut, **trims**, resizes and writes RGBA PNG.

Two things it exists to stop you doing, both of which fail *silently* and leave
a white box that still reports `hasAlpha: true`:

- `composite({ blend: 'dest-in' })` with a greyscale mask — `dest-in` reads the
  mask's alpha, and a grey PNG is fully opaque, so nothing is cut.
- `png({ palette: true })` as a compression step — libimagequant drops alpha.

Always verify by counting transparent pixels. The script does; trust its table.

### Manifest options

| Key | Default | Meaning |
|---|---|---|
| `tol` | `14` | How far a pixel may stray from the sampled backdrop and still count as background. Raise for noisy/JPEG-fringed renders. |
| `holes` | `false` | Also clear white islands the border fill cannot reach. |
| `holeMinFrac` | `0.008` | How big an island must be (share of the image) before it counts as a hole rather than a highlight. |
| `blur` | `2` | Feather radius on the cut edge. |
| `width` | `512` | Output width after trimming. |

**`holes` is opt-in on purpose.** Turn it on for a *frame*, a *ring*, a *medal
ribbon*, a *padlock shackle* — anything with a genuine see-through gap. Leave it
off for a blank sign, an empty progress bar or a glass bottle, whose white
**face** is the artwork; clearing that leaves you an outline and nothing else.

### Reading the audit

| Column | What it means |
|---|---|
| `transparent` | Share of the canvas that is see-through. Near 0% on a non-square asset means the cut failed. |
| `fill` | How much of the canvas the artwork's bounding box covers. **Low is the bug** — the subject is a speck in a big empty box, so it looks tiny at its rendered size. |
| `margin` | Dead space around the artwork. Should be ~0% after trimming. |

A square asset (a tile, a door, a card) legitimately reports ~0% transparent —
that is not a failed cut. Check the picture before "fixing" it.

**Never `--retrim` these:**
- `frame-*.png`: decorative frames. Their padding is part of the geometry
  (the PNG avatar-frame overlays and `GGAvatarFrame` were removed; avatar
  frames are SVG in `components/avatarFrames.tsx`).
- `pin-*.png` — map pins are anchored by their bounding box
  (`translate(-50%,-100%)` puts the box's bottom on the coordinate). Trimming
  asymmetric padding moves where the pin actually points.

---

## 2. The house style block

Paste this in front of **every** prompt so the set stays coherent with the 72
icons already delivered:

> Chunky stylised game icon, vector illustration, thick dark navy outline,
> smooth cel shading with soft inner gradients and a glossy highlight, rich
> violet-purple and gold-yellow palette with warm accents, slight 3/4 top-down
> perspective, centred composition, no text, no drop shadow on the ground,
> **plain flat pure-white background**, high contrast, crisp edges, 1024×1024.

For the mascot, swap the first clause for:

> Chubby rounded blob character with simple dot eyes, soft matte body, friendly
> silhouette, thick dark navy outline, …

**Rules that keep the die-cut clean:**
1. Say *plain flat pure-white background* — never "transparent", never "isolated
   on white with soft shadow" (a ground shadow fuses the subject to the
   backdrop and the flood fill eats into it).
2. Ask for **no ground shadow / no reflection**.
3. Keep the subject off the frame edge — the flood fill starts at the border, so
   art touching the edge will not cut. Add *"generous margin around the
   subject, fully inside frame"*.
4. Avoid pure-white subject areas that touch the outside, or they key out with
   the backdrop. If the subject must be white, ask for *"off-white / light grey
   subject"* and recolour later.

---

## 3. Delivered — 2026-08-28 drop (72 files)

All cut, trimmed and committed to `public/gg/assets/`.

| Group | Files |
|---|---|
| Chests (12) | `chest-wood-closed` `chest-wood-closed-alt` `chest-wood-idle` `chest-wood-cracked` `chest-wood-open` `chest-silver-closed` `chest-gold-closed` `chest-gold-burst` `chest-open` `chest-open-light` `chest-gem` `chest-debris` |
| Locks & keys (3) | `lock-closed` `lock-broken` `key-gold` |
| Streak (6) | `streak-flame-small` `streak-flame-big` `streak-flame-blue` `streak-flame-out` `streak-freeze` `streak-calendar` |
| Puzzle (4) | `puzzle-piece` `puzzle-scattered` `puzzle-grid` `puzzle-tile-glow` |
| Explore / tour (10) | `explore-pin` `explore-pin-unknown` `explore-pin-star` `explore-compass` `explore-door` `explore-school` `explore-floors` `explore-flag` `explore-path` `explore-sign` |
| Currency (10) | `coin-g` `coin-pair` `coin-stack-v2` `coin-burst` `coin-spill` `gem-v2` `gem-tokens` `gem-cracked` `shard` `shard-group` |
| Boosts (6) | `boost-potion` `boost-potion-coins` `boost-bottle-empty` `boost-orb` `boost-ring` `boost-badge` |
| Bots (4) | `bot-bekier` `bot-mierzwa` `bot-wachala` `bot-weglarz` |
| Medals (3) | `medal-gold` `medal-silver` `medal-bronze` |
| Frames (5) | `frame-gold` `frame-silver` `frame-bronze` `frame-picture` `share-card` |
| UI (9) | `podium` `sparkle-star` `confetti` `shield` `bar-full` `bar-empty` `stopwatch` `hourglass` `ticket` |

> **Bot avatars are named after the teacher each represents.** Mapping confirmed
> by the owner:
>
> | File | Bot | ELO | Character |
> |---|---|---|---|
> | `bot-bekier` | bekier | 100 | Jokes about AI-built sites; secretly knows everyone uses AI; two-week assignments; would prefer plain HTML with inline styles, ideally no CSS. |
> | `bot-mierzwa` | mierzwa | 500 | "Nice site, but does it have a C++ backend?" "How much did *you* write?" General programming needling. |
> | `bot-wachala` | wąchała | 1500 | Networking and servers. "My machine could run this." "Shall we host it on my servers?" "Does it have DDoS protection?" "You didn't leave an API key in the dev console?" |
> | `bot-weglarz` | węglarz | 2500 | Networks. Says little. Meant to read as intimidating. |
>
> **The ladder is complete on these four faces.** `lib/bots/roster.ts` ships ten
> bots: the four teachers above, plus six tier variants that reuse the same
> portraits with a hue shift and an ELO chevron. No new art is required for the
> feature to work.
>
> | Key | ELO | Face |
> |---|---|---|
> | `bekier` | 100 | `bot-bekier` |
> | `bekier-mac` | 250 | `bot-bekier` |
> | `mierzwa` | 500 | `bot-mierzwa` |
> | `mierzwa-kawa` | 800 | `bot-mierzwa` |
> | `wachala-dyzur` | 1150 | `bot-wachala` |
> | `wachala` | 1500 | `bot-wachala` |
> | `wachala-serwerownia` | 1850 | `bot-wachala` |
> | `weglarz-zastepstwo` | 2150 | `bot-weglarz` |
> | `weglarz` | 2500 | `bot-weglarz` |
> | `weglarz-7` | 3000 | `bot-weglarz` |
>
> The six faces in §4.3 are therefore a *nice-to-have*: generating them lets the
> variants become distinct characters instead of tinted repeats. Nothing breaks
> without them.

---

## 4. Prompts for the next batch

### 4.1 Daily puzzle

The puzzle image itself is **cropped from an existing panorama at runtime** — no
art needed for it. These are the surrounding UI pieces.

| Target file | Prompt (after the style block) |
|---|---|
| `puzzle-solved-stamp.png` | A round rubber-stamp badge with a bold check mark and a laurel sprig, gold on violet, slightly worn ink edges, generous margin around the subject. |
| `puzzle-failed-stamp.png` | A round rubber-stamp badge with a cracked jigsaw piece and a small X, muted grey-violet, worn ink edges. |
| `puzzle-attempt-pip.png` | A single small hexagonal token with a glowing violet dot in the centre, used as a "guess remaining" pip, generous margin. |
| `puzzle-attempt-pip-spent.png` | The same hexagonal token but dark, dim and cracked, the glow extinguished. |
| `puzzle-daily-tile.png` | A calendar day tile with a jigsaw piece embossed on its face, violet and gold, small gold star in the corner. |
| `puzzle-hint.png` | A glowing violet lightbulb shaped like a jigsaw piece, warm inner glow. |
| `puzzle-perfect.png` | A completed 3×3 jigsaw square radiating golden light from its seams, tiny sparkles around it. |
| `puzzle-timer-fast.png` | A stopwatch with motion streaks behind it and a small flame at its base, suggesting a fast solve. |

### 4.2 Explore / learn-map

Room-type markers for the area editor. Keep them all the same weight so they sit
together on a floor plan.

| Target file | Prompt (after the style block) |
|---|---|
| `room-lab.png` | A rounded conical flask with bubbling violet liquid and a small spark, science-lab marker. |
| `room-gym.png` | A chunky dumbbell crossed with a bouncing ball, gym marker. |
| `room-canteen.png` | A tray with a bowl and a cup, canteen marker. |
| `room-library.png` | Three stacked books with a violet ribbon bookmark, library marker. |
| `room-office.png` | A desk bell beside a small stack of papers, office marker. |
| `room-toilet.png` | A simple door plaque with a violet droplet symbol, restroom marker. |
| `room-stairs.png` | A short flight of stairs seen at 3/4, with a violet up-arrow. |
| `room-lift.png` | A lift door pair with a violet up/down chevron between them. |
| `room-corridor.png` | A receding corridor arch with a dotted violet path running through it. |
| `room-outside.png` | A small tree beside a paving slab, outdoor-area marker. |
| `explore-here.png` | A pulsing "you are here" marker: a violet pin over three concentric glowing rings. |
| `explore-tour-bubble.png` | An empty rounded speech bubble with a thick gold border and a small tail, blank violet face for text. |
| `explore-area-highlight.png` | A soft-edged rounded rectangle of translucent violet light, like a highlighted zone on a map. |

### 4.3 Bots and the ELO ladder

Six more faces to reach ten (all four named teachers are now cut). Keep them
the same framing as the four delivered:
**shoulders-up avatar portrait, front facing, neutral background**.

| Target file | Prompt (after the style block, using the *avatar* framing) |
|---|---|
| `bot-e.png` | Shoulders-up cartoon avatar of a man with a short beard and a dark hoodie, calm expression. |
| `bot-f.png` | Shoulders-up cartoon avatar of a man with grey hair and round wire glasses, slight smirk. |
| `bot-g.png` | Shoulders-up cartoon avatar of a man in a knitted jumper holding a coffee mug. |
| `bot-h.png` | Shoulders-up cartoon avatar of a young man with headphones around his neck. |
| `bot-i.png` | Shoulders-up cartoon avatar of a man in a shirt and lanyard, arms crossed, confident. |
| `bot-j.png` | Shoulders-up cartoon avatar of a stern man in a dark blazer, unimpressed expression. |
| `elo-chevron-1.png` … `-5.png` | A single stacked chevron insignia, one to five bars, bronze → silver → gold → violet → black-and-gold, worn metal finish. |
| `bot-badge.png` | A small square badge with a friendly robot face and the letters "BOT" omitted, violet and gold. |

### 4.4 Chests — remaining states

The twelve delivered cover closed/cracked/open/burst. These finish the
choreography.

| Target file | Prompt (after the style block) |
|---|---|
| `chest-wood-shake.png` | A wooden treasure chest tilted mid-shake with small motion arcs on either side and dust puffing from its base. |
| `chest-silver-cracked.png` | A silver-banded treasure chest with a jagged crack across its lid, violet light leaking out. |
| `chest-silver-open.png` | An open silver-banded treasure chest, empty interior, lid thrown back. |
| `chest-gold-cracked.png` | A gold treasure chest with a deep glowing crack across the lid, light spilling through. |
| `chest-gold-open.png` | An open gold treasure chest with rays of warm light rising from inside. |
| `chest-locked-timer.png` | A wooden chest with a heavy padlock and a small hourglass hanging from it, indicating a cooldown. |
| `chest-key-fragment.png` | A single jagged fragment of an ornate gold key, glowing faintly at the break. |
| `chest-shockwave.png` | A flat expanding ring of white-gold light with a soft violet rim, seen top-down, for an impact frame. |

### 4.5 Streak and mascot

| Target file | Prompt (after the style block) |
|---|---|
| `streak-milestone-7.png` | A gold shield badge with a flame and the numeral 7 embossed, violet ribbon behind. |
| `streak-milestone-30.png` | The same shield in deeper gold with a double flame and the numeral 30. |
| `streak-milestone-100.png` | The same shield in black and gold with a crown and the numeral 100. |
| `blob-wave.png` | *(mascot framing)* Chubby rounded blob character waving one stubby arm, cheerful. |
| `blob-point.png` | Chubby rounded blob character pointing off to one side with a helpful expression. |
| `blob-fire.png` | Chubby rounded blob character grinning with a small flame floating above its head. |
| `blob-chest.png` | Chubby rounded blob character hugging a small wooden treasure chest. |
| `blob-puzzle.png` | Chubby rounded blob character holding a single jigsaw piece and looking pleased. |

### 4.6 Sharing

| Target file | Prompt (after the style block) |
|---|---|
| `share-badge-puzzle.png` | A rounded plaque with a jigsaw piece and a small stopwatch, designed to sit on a social share card. |
| `share-badge-streak.png` | A rounded plaque with a flame and a laurel sprig. |

### 4.7 Now shipped, and what would improve it

Everything below is **live in code already**, using art that exists. These are
the upgrades, not blockers — each one replaces a stand-in.

| Where it is used | Standing in today | What would replace it |
|---|---|---|
| `GorekDock` mascot poses | the 12 `blob-*.png`, downscaled to 256 px by `npm run art:blobs` | the 5 poses in §4.5 (`blob-wave`, `blob-point`, `blob-fire`, `blob-chest`, `blob-puzzle`) |
| Bot portraits in the picker and taunt bubble | the 4 teacher faces, hue-shifted per tier | the 6 faces in §4.3, so each variant is its own character |
| Bot ELO rank insignia | `sparkle-star.png`, repeated 1–5 times | `elo-chevron-1…5` from §4.3 |
| Room markers on `/lern-map` | `explore-pin.png` for every room type | the 13 markers in §4.2 — wire them into `roomTypeArt()` in `lib/mapAreas.ts`, one line each |
| Puzzle result screen | `puzzle-grid` / `blob-thinking` | `puzzle-solved-stamp`, `puzzle-failed-stamp`, `puzzle-perfect` from §4.1 |
| Puzzle guess counter | plain text ("Strzały: 2") | `puzzle-attempt-pip` / `-spent` from §4.1 |

> **The puzzle image itself needs no art.** It is cropped from an existing
> panorama at generation time by `scripts/generatePuzzle.ts`.

### 4.8 Where the die-cut pipeline is wired in

`scripts/blob-sm.mjs` is a worked example of the second half of the pipeline:
it takes already-cut art and produces a smaller variant, and it deliberately
does **not** use `png({ palette: true })` — libimagequant drops the alpha and
leaves a white box that still reports `hasAlpha: true`. Verify by counting
transparent pixels, never by eye:

```bash
node -e "const sharp=require('sharp');(async()=>{const{data,info}=await sharp('public/gg/assets/blob-idle-sm.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});let c=0;for(let i=3;i<data.length;i+=4)if(data[i]<8)c++;console.log((100*c/(info.width*info.height)).toFixed(1)+'% transparent')})()"
```

---

## 5. After generating

1. Drop the renders in a scratch folder.
2. Add rows to `scripts/newart.manifest.json` — `src`, `out`, and `holes: true`
   only where the subject has a genuine see-through gap.
3. `node scripts/diecut.mjs --manifest scripts/newart.manifest.json`
4. Read the table. Anything reported opaque that is **not** a square tile has
   failed — open it, check whether the backdrop was actually flat, and raise
   `tol`.
5. `node scripts/diecut.mjs --audit public/gg/assets` and confirm the new rows
   sit near 100% `fill`.
6. Add manifest entries in `lib/ggAssets.ts` so the art is addressable as
   `ggArt('key')` instead of a hardcoded path.
