# Design system — Górka Guesser

The app is built on a design system taken from a Claude Design project:

> https://claude.ai/design/p/4b95fbd3-4ee6-458d-884b-e56d1084b8de

Direction: **Y2K × graffiti × wlepki** — a dark grid-paper wall with die-cut
spray art stuck on top. Sharp edges, hard black borders, cream halo rings, hard
offset shadows, everything rotated a degree or two off square. No rounded
"AI-card" surfaces, no blurred shadows, no gradient panels.

Both colour schemes are first-class. The accent colours (pink, yellow, lime,
cyan, purple, orange) are deliberately **identical** in light and dark — the
design shouts the same either way; only the surface/ink ramp flips.

---

## Status

**Complete.** All 137 pieces of artwork, all 105 icons, the 10 line SVGs and the
four brand fonts are committed under `public/gg/`. `lib/ggAssets.ts` resolves
every key directly — the `pending` / `fallback` escape hatch from the first
import pass has been removed, because nothing is missing any more.

Art that nothing referenced was deleted in December 2026 (about 22 MB: unused
frames, badges, floor and night panoramas, videos and the plain `splotch-*`
files), so the counts above are the original import, not what is in the repo
now. `git log --diff-filter=D -- public/gg/assets` lists what went.

Twenty-one files could not be pulled through the design MCP (it truncates any
binary over ~192 KiB). They were reconstructed instead, and that is worth
knowing if you ever re-sync from the design project:

| Asset | How it got here |
|---|---|
| `pano-02s` … `pano-06s.jpg` | Regenerated from the real game panoramas (`public/panoramas/pano_02…06.jpg`) at 2400×1200. `pano-01s.jpg` was verified to be `pano_01.jpg` downscaled, so these are the genuine article, not lookalikes. |
| `pano-night.jpg` | Night-graded from `pano_07.jpg`, because the design's own source was a night-transform of a panorama. Removed later as unused. |
| `splotch-*.png`, `cut-splotch-*.png` (12; only the six `cut-` ones are still in the repo) | Generated procedurally: fBm-displaced blobs plus a speckle halo, transparent background, in the six brand colours. Deterministic: same seed, same art. |
| `knot.png` | Drawn as an SVG chrome trefoil in the Y2K chrome ramp. |
| `bg-c.jpg`, `cut-flower-spray.png` | Derived from the design's own source uploads / `flower-spray.png`. |
| `butterfly.png`, `cd.png`, `smiley-red.png`, `checker-heart.png`, `paper-teal.png`, `flower-spray.png` | The design ships these as opaque renders on a white backdrop, so they showed up as white boxes. Background removed here with a border flood-fill, which preserves the specular highlights and cream paper rims *inside* the subject that a luminance key would eat. |

**Two traps if you ever redo that background removal.** Both silently produce a
white box that still reports `hasAlpha: true`, so check the actual share of
transparent pixels, not the flag:

- Do **not** apply the mask with `composite({ blend: 'dest-in' })` and a
  greyscale PNG. `dest-in` reads the mask's *alpha* channel, and a grey PNG is
  fully opaque, so the cut does nothing at all.
- Do **not** finish with `png({ palette: true })`. libimagequant drops the alpha
  channel here and undoes the whole thing.

Write the mask straight into the RGBA buffer and encode from raw. Feather it
with a hand-rolled box blur — round-tripping a one-channel buffer through sharp
loses the stride and shreds the image into stripes.

Seven more assets were replaced rather than added: the repo previously held
JPEG-derived opaque copies of `balloon`, `cursor`, `flipphone`, `lollipop`,
`pixel-heart`, `planet-black` and `sparkle-black`. The design project's real
die-cut transparent PNGs are now in place.

---

## Where things live

| Path | What it is |
|---|---|
| `lib/ggAssets.ts` | Art manifest + indexed helpers. The only file that names an asset path. |
| `app/globals.css` | Tokens for both schemes, keyframes, and the `gg-*` utilities. |
| `app/layout.tsx` | Font loading (`next/font`), theme provider, consent bootstrap. |
| `components/gg/` | Design-system primitives. |
| `components/ThemeProvider.tsx` | `next-themes` wrapper — `class` attribute, storage key `gg-theme`. |
| `public/gg/assets/` | The artwork and the two video loops (chrome, foil). |
| `public/gg/icons/<group>/` | 105 icons, named `<group>_<name>.png`. |
| `public/gg/icons/svg/` | 10 line SVGs. |
| `public/gg/fonts/` | Zupiter, Paytone One, Saira Semi Condensed, GG Bazgrol, with their licence texts. |

## Using it

Never hardcode a path under `/gg/`. Go through the manifest:

```ts
import { ggArt, ggIcon, ggAvatar, ggRank, ggBotAvatar, GG_FLOOR_ART,
         ggPanoStrip, ggVideo, ggSvg } from '@/lib/ggAssets'

ggArt('blobCelebrate')          // /gg/assets/blob-celebrate.png
ggIcon('nature', 'map-pin')     // /gg/icons/nature/nature_map-pin.png
ggRank(4)                       // /gg/assets/rank-4.png
```

Adding an asset is one file drop plus one line in `GG_ART`.

### Fonts

`font-display` Zupiter (headlines, buttons) · `font-num` Paytone One (**every**
numeral, score and currency value) · `font-ui` Saira Semi Condensed (labels, body) ·
`font-hand` GG Bazgrol (handwritten asides) · `font-mono` Space Mono (micro-caps
captions) · `font-sans` Space Grotesk (default).

### Tailwind scale remap

`globals.css` rebinds the built-in `slate-*` / `indigo-*` / `violet-*` /
`amber-*` / `rose-*` / `emerald-*` / `cyan-*` scales onto GG tokens, so legacy
utilities still resolve to on-brand colours. This is a safety net for code that
has not been touched yet — not a licence to leave old markup alone. Replace the
*shapes*, not just the colours.

The remap block **must not** be `@theme inline`: `inline` bakes the literal
value into each utility, which would freeze the palette in light mode.

---

## Do not restyle

These are cosmetics players have bought and must keep their current appearance:

- the frame gradients in `components/UserAvatar.tsx`
- `components/TitleBadge.tsx`
- `lib/profileThemes.ts`
- the `.theme-zloty-anim` and `.gg-bg-*` rules at the bottom of `globals.css`

Restyling the chrome *around* them is fine.

---

## Licensing

| Font | Role | Licence |
|---|---|---|
| Zupiter | Display / headlines | **CC0**, confirmed in the font's own metadata |
| Paytone One | Numerals, stat values | **SIL OFL 1.1** |
| Saira Semi Condensed | UI labels, body | **SIL OFL 1.1** (Reserved Font Name "Saira", shipped unmodified) |
| GG Bazgrol | Handwritten accents | **SIL OFL 1.1**, our own face, generated from Baloo 2 by `scripts/fonts/gg-bazgrol.py` |

Until December 2026 the numeral, label and handwritten faces were Palamecia
Titling and Pakenham Rg (Typodermic desktop EULA, no redistribution) and
Gwibble (no licence at all). They were replaced with the open-licence faces
above and removed from the repository's history so the code could be published.
The licence texts sit next to the font files. The redesign is free to pick a
final set; anything new has to allow redistribution, because the fonts live in
this public repository.

---

## Verifying

```bash
npx tsc --noEmit
npm run lint
npm run build
```

Then walk the routes in **both** schemes (the navbar toggle, or set
`localStorage['gg-theme']`):

`/` · `/home` · `/game` · `/versus` · `/queue` · `/shop` · `/level-rewards` ·
`/profile` · `/leaderboard` · `/earn` · `/referrals` · `/contact` ·
`/submit-location` · `/login` · `/register` · `/regulamin` · `/changelog` ·
`/admin` · a bad URL for the 404.

Open DevTools and confirm there are no 404s on `/gg/…`.
