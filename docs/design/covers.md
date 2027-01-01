# Profile covers

Every profile theme has a 3D scene on top of the page, built from the theme's own
subject, and one everybody starts with. The list is `PROFILE_COVERS` in
`lib/redesign/profileCovers.ts`, keyed by the shop item's name: rename both
together, or everybody who wears it falls back to the plain cover.

| Piece | Class | What it is |
|---|---|---|
| Background | `.thb-<id>` | the moving wall of the whole profile, plain CSS |
| Card colours | `.themed.tm-<id>` | paper, dots, bars, badges. Three are light: Złoty Świt, Zeszyt w kratkę, Świadectwo |
| Cover | `.cv-<id>` | one transparent picture, 1280 x 480 (`-m.webp`, 960 x 360, for phones and small places) |
| Moving parts | `.cvp-<id>-<n>` | the same picture cut with `clip-path`, each part with its own small motion |
| In front | `.cvf-petals`, `-snow`, `-bubbles`, `-rain`, `-embers`, `-leaves` | what falls past the camera |

In React: `ThemeBackground`, `ProfileCover` and `ThemeSwatch` from
`components/redesign/ProfileCover.tsx`, `themeClasses(name)` for the wrapper. All
of it works only inside `.gg`.

- The picture stands at the right end of the box and its ground is stretched to
  the left, so the box can be as wide as the screen.
- On a phone the avatar and the nick stand on the torn edge under the cover. The
  cover, the name and the paper are one page: they scroll away together under the
  bar on top, on a phone and on a computer.
- A player's own picture (`User.bannerUrl`) hangs on the theme's wall as a taped
  print (`CoverPhoto`), 4 : 1 on a computer and the middle 3 : 1 of it on a phone.
  `bannerBlurBg` shows the whole picture on a blurred copy of itself, `bannerY`
  says which part of an old picture of another shape shows.
- The same swatch stands for a theme in the shop, the pass, the backpack and the
  seasons page, so the two cannot drift apart.

## A new theme

1. A picture 1280 x 480, transparent, ground reaching both edges, in
   `public/gg/r/covers/<id>.webp`, and a 960 x 360 copy `<id>-m.webp`.
2. In `styles/redesign/covers.css`: `.cv-<id>` with the two addresses,
   `.thb-<id>`, `.gg.tm-<id>`, each ending with `:where(.gg, .gg *)` like its
   neighbours. Moving parts are optional: with `parts: 0` in the list the whole
   picture simply stands still.
3. A line in `PROFILE_COVERS`, and the shop item with the same name.
4. The rule from `AGENTS.md` stays: a theme must look like the thing it is named
   after, with a shape no other theme has.
