# The look of GórkaGuesser

The idea in one line: a school wall covered in stickers. Ink outlines, torn
paper, halftone dots, loud lettering, nothing perfectly straight, nothing fully
still. If a screen starts to look like a dashboard with rounded cards and soft
shadows, it has left the design.

This is the look from January 2027 ("Plan lekcji"). The one before it (grid
paper, light and dark theme, the Gorek mascot) is gone. More detail per topic:
[3D scenes](3d.md), [profile covers](covers.md), [floor plans](maps.md),
[sounds](sounds.md) and [who recorded them](sounds-credits.md).

## Where things live

| Path | What it is |
|---|---|
| `components/redesign/` | The shared parts: `Screen`, `GamePage`, `Island`, `Dock`, `Wall`, `WordArt`, `ui.tsx` (buttons, chips, tape, sheets), `ProfileCover`, `3d/` |
| `components/redesign/app/` | What ties them to the game: `AppShell` (one per route group), `AppPage`, `AppIsland`, `say()`, the guest's sheet, keys, layers |
| `styles/redesign/` | The style sheets. `index.css` imports them all; `app/*.css` has one sheet per part of the game |
| `lib/redesign/` | Sounds, 3D engine, covers, default avatars, layout maths |
| `public/gg/r/` | The art: `3d/` renders, `brand/`, `covers/`, `icons/`, `sfx/`, `splash/`, `y2k/` |
| `lib/ggAssets.ts` | Names for art that code needs a path to |

## Start a page

`AppPage` for a page with a title: it draws the wall, the island on top, the
dock or the side rail, the title and the sheet of dotted paper that scrolls.
`Screen` for a full screen of your own (the play screen, a round, a chest).
Every page has exactly one `<main id="tresc" tabIndex={-1}>`.

- **Scope.** Rules in `styles/redesign` work only inside `.gg` (the admin panel:
  `.adm`). End a new selector with `:where(.gg, .gg *)` and start new keyframes
  with `ggr-`. The sheets sit in `@layer components`, so a Tailwind utility on
  the same element wins.
- **Tailwind's reset.** The design counts on browser defaults (content-box,
  margins, lists). `compat.css` gives them back inside `.gg`. Put class `tw` on
  the root of a part written with utilities to keep the reset there.
- **Two layouts, never one stretched.** `useLayout()` says which one it is and
  gives the zoom, the height and the notch. The phone's is 390 wide and is used
  up to 620 px and on upright tablets; everything else gets the computer's, laid
  out for 1300 x 760 and zoomed. A page never scrolls as a whole; lists scroll
  inside the paper. The profile is the exception: one scroller under the bar.
  On a phone also check 390 x 664: that is what an iPhone leaves under Safari's
  bars. There the top of a page and the sun behind GRAJ are smaller (`.gptop`,
  `.gpgap`, `.pdock` in `app/shell.css`), by a media query on the proportions.
- **`zoom`.** `getBoundingClientRect()` gives zoomed pixels inside a screen.
  Divide by `useLayout().zoom`, or use `onCanvas()` from `3d/useStage.ts`.
- **`clip-path` cuts shadows and focus rings.** Shadows sit on a wrapper
  (`.btnw`, `.chw`), focus outlines are drawn inside.
- **`filter: url(#stk)` is expensive on big or moving things.** Keep it on small
  still ones: a title, a tape, the dock. Never on something that scrolls.

## Colours

| Name | Value | Where |
|---|---|---|
| Pink | `#ff3d9a` | GRAJ, the one main action, Solo |
| Yellow | `#ffd02e` | "take it": claim, confirm, coins, level |
| Purple | `#7b2ff2` | the wall, Versus |
| Lime | `#8fd41f` | done, ready, online, XP, Eksploruj |
| Cyan | `#22c9e0` | gems, information, Puzzle |
| Orange | `#ff6b1a` | streak, Szybki mecz, the shop |
| Ink / Cream | `#141118` / `#fff8ec` | outlines and text on light / paper and text on dark |
| Dot paper | `#24094a` with `#7b2ff2` dots | the sheet a page lies on |
| Wall | `168deg, #3a0f86, #5d18bd 46%, #93209f` | behind everything, under the halftone shader |

A screen sets two variables: `--acc` (its own colour) and `--pop` (the loud
second one). `.m-solo`, `.m-versus`, `.m-puzzle`, `.m-quick`, `.m-explore` do it
for modes, `.p-shop`, `.p-pass`, `.p-rank`, `.p-friends`, `.p-me` for pages.

Text on pink, yellow, lime, cyan and orange is ink. Small text on dot paper is
cream or `#d9c8f5`, never purple.

## Type

| Variable | Face | Used for | Licence |
|---|---|---|---|
| `--font-palamecia` | GG Titling, made from Paytone One | numbers, buttons, chips and, as `WordArt`, every big word | SIL OFL 1.1 |
| `--font-pakenham` | GG Text, made from Saira Semi Condensed | everything you read: descriptions, names, settings | SIL OFL 1.1 |
| `--font-zupiter` | Zupiter | capitals on black tape: section names and short facts | CC0 |
| `--font-space-mono` | Space Mono 700 | 10 to 12 px capitals: quiet notes and units | SIL OFL 1.1 |
| `--font-space-grotesk` | Space Grotesk | long legal text | SIL OFL 1.1 |

The variables keep the names of the commercial faces the design was drawn with;
the files never were and never will be in this public repository. GG Titling and
GG Text are our own cuts of open fonts, made by `scripts/fonts/gg-faces.py`, with
their licence texts next to them in `public/gg/fonts`. A new font has to allow
redistribution. The shop's own fonts (`lib/shopFonts.ts`) only draw the nicks of
people who wear them.

Never set a paragraph in the titling face or in Zupiter. `WordArt` is capitals
only and hidden from screen readers: the heading around it carries the words in
`aria-label`.

## Parts

| Part | Class or component | Rule |
|---|---|---|
| Page | `AppPage` | dark dot paper with a torn top over the wall; the title stays behind it |
| Button | `Btn`, `BtnLink` | one pink per screen; yellow claims, lime accepts, cream is quiet or takes back, black reports |
| Chip | `Chips` | the chosen one lifts, tilts and turns `--pop` |
| Tape | `Tape`, `Section` | names a section, tilted a degree or two |
| Paper card | `clip-path: var(--paper)` on cream | things you hold: a note, a dialog, the try-on |
| Row | `.pvr`, `.rw` | a person or a result on one paper strip with a status dot: lime online, yellow in a lobby, pink playing, grey away |
| Sheet | `Sheet` | from the bottom on a phone, in the middle on a computer |
| Message | `say()` | one line on black tape, with "Cofnij" when it can be taken back |
| Burst | `clip-path: var(--burst)` | level, "new", the open tab. It spins slowly |
| Sticker outline | `.stk` (big), `.stks` (small) | cream halo, ink ring, hard shadow |

- Shadows are hard and offset (`5px 7px 0`), never blurred.
- Corners are cut, not rounded. Circles are only avatars, coins and rings.
- Everything leans a little: 1 to 5 degrees, alternating. Text you read stays level.
- Rarity is a colour behind the thing (`.r-common` to `.r-legendary`), so nobody has to read it.
- Anything that can be taken back happens at once and leaves "Cofnij". Ask first
  only before what cannot: blocking somebody, unlinking the school account,
  ordering the real coin.
- A setting saves the moment it is touched. There is no Save button except where text is typed.
- A thing that is locked says why and what opens it. No dead buttons.

## Art

- No mascot, and no new one. The only logo is the pink one with the crown
  (`brand/logo.webp` on a page, `brand/logo.png` for people who download it,
  `brand/logo-mark.png` for small places). PNG art gets a palette before it goes
  in: `sharp(file).png({ palette: true, quality: 92 })` makes it three times
  lighter and looks the same.
- White icons with a black outline are the original pictures from
  `public/gg/icons`. The screens use copies at the size they are shown, in
  `public/gg/r/icons`: need another one, make its copy there. Do not redraw them
  as SVG and do not swap them for an icon library.
- Coloured objects (coins, gems, chests, boosts, medals, avatars) are the 3D
  renders from `public/gg/r/3d`: transparent WebP at two to three times the size
  they are shown at.
- What players bought (frames, titles, nick styles, pins, themes, fonts) is drawn
  by its own renderer. See [AGENTS.md](../../AGENTS.md), "Cosmetics".

## Motion

| What | How |
|---|---|
| Letters land | from 2.8 times the size, 55 ms apart, 550 ms each, squash and settle |
| Boil | big icons and letters snap between three poses, about three a second. Not a smooth float |
| Mode change | three slanted bars cross the stage in 460 ms: black, cream, the mode's colour |
| Big moment | white flash, a burst pops in, a 500 ms shake, stars fly out. Only for a found match, a win, a new level and an opened chest |
| Press | the thing goes down by its own thickness at once; it springs back on release |
| Numbers | roll to the new value in 600 ms; coins fly from where they were earned to the purse first |

Spring curve for arrivals: `cubic-bezier(.2, 1.5, .3, 1)`; for leaving and
folding: `cubic-bezier(.2, .9, .2, 1)`.

## Accessibility

The five switches in `lib/accessibility.ts` are attributes on `<html>`:

| Switch | Attribute | What a new part has to do |
|---|---|---|
| Mniej ruchu | `data-a11y-motion` (and `prefers-reduced-motion`) | animate with CSS classes: the global rules switch them off. Anything driven from JavaScript asks `prefersReducedMotion()` and shows the result in place |
| Wysoki kontrast | `data-a11y-contrast` | use the variables; `styles/redesign/a11y.css` has the overrides |
| Wyprostowany układ | `data-a11y-flat` | sets `rotate: none` on everything, so a turn that means something (an arrow, a hand of a clock) uses `transform: rotate()` |
| Podkreślone linki | `data-a11y-links` | nothing |
| Powiększenie interfejsu | `data-a11y-zoom` | `GamePage` lets the enlarged page be moved about; a full screen of your own must allow it too (`big` in `useLayout()`) |

Touch targets are at least 44 px. A sound or a colour never carries information
alone. Keyboard: space plays, arrows change the mode, Escape goes back.

## Sizes

Phone boards are 390 x 844, computer ones 1440 x 810. The dock is 114 high, the
island 50 at 20 from the top. A screen is done when it holds at 390 x 664,
360 x 640, 430 x 932, 768 x 1024, 844 x 390, 1280 x 720 and 1920 x 1080 too.

## Link previews

What Discord, Messenger and the others show under a pasted link, always 1200 x 630.

| Link | Picture |
|---|---|
| Any public page | `public/opengraph/gg-og-2027.jpg`, named once in `components/site/metadata.ts` (`SHARE_IMAGE`) |
| A room, a player, the puzzle | `OgCard` in `lib/og/card.tsx`: words drawn per link over `public/opengraph/gg-card-2027.jpg` |

- They keep a picture by its address for days. A new picture gets a new file name and a redirect from the old one in `next.config.ts`.
- It is looked at about 400 px wide: the logo, one photo of the school and three words, nothing smaller than the address.
- `OgCard` is drawn by satori: TTF and OTF fonts only, no `filter`, no CSS variables.
