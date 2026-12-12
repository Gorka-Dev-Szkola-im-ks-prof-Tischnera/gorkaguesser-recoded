import {
  Press_Start_2P,
  Permanent_Marker,
  Bungee,
  Caveat,
  Silkscreen,
  Rubik_Mono_One,
  Monoton,
  VT323,
} from 'next/font/google'

/* ── Season shop fonts: the next/font loaders ───────────────────────────────
   The eight faces sold in the "Plan lekcji" season, self-hosted by next/font
   at build time (the CSP only allows `font-src 'self'`).

   `preload: false` on every one: a shop font is shown on a handful of names,
   so a page should not fetch eight families up front. The browser downloads
   a face only when some text on screen actually uses it; `display: 'swap'`
   shows the fallback until then.

   IMPORT ONLY FROM REACT / NEXT CODE. A plain Node import (tsx seed, the
   socket server) gets undefined loaders and throws, because the next/font
   calls are compiled away by Next. Seeds and the server use lib/shopFonts.ts,
   which only holds strings.

   Each loader also defines a `--font-shop-*` variable. lib/shopFonts.ts
   resolves the families through those variables, the same way it does for
   the older fonts, so the root layout must put SEASON_FONT_VARIABLES on
   <html> next to its own `fontVars` (one line in app/layout.tsx). Until then
   `seasonFontFamily()` below works without the layout, from any component
   that imports this file.
   ─────────────────────────────────────────────────────────────────────────── */

const pressStart = Press_Start_2P({
  weight: '400',
  subsets: ['latin', 'latin-ext'],
  variable: '--font-shop-pressstart',
  display: 'swap',
  preload: false,
})
/* Google serves Permanent Marker as latin only: ą ę ł ś ż come from the
   fallback face (see SEASON_FONTS in lib/shopFonts.ts). */
const permanentMarker = Permanent_Marker({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-shop-marker',
  display: 'swap',
  preload: false,
})
const bungee = Bungee({
  weight: '400',
  subsets: ['latin', 'latin-ext'],
  variable: '--font-shop-bungee',
  display: 'swap',
  preload: false,
})
const caveat = Caveat({
  weight: ['400', '700'],
  subsets: ['latin', 'latin-ext'],
  variable: '--font-shop-caveat',
  display: 'swap',
  preload: false,
})
const silkscreen = Silkscreen({
  weight: ['400', '700'],
  subsets: ['latin', 'latin-ext'],
  variable: '--font-shop-silkscreen',
  display: 'swap',
  preload: false,
})
const rubikMono = Rubik_Mono_One({
  weight: '400',
  subsets: ['latin', 'latin-ext'],
  variable: '--font-shop-rubikmono',
  display: 'swap',
  preload: false,
})
const monoton = Monoton({
  weight: '400',
  subsets: ['latin', 'latin-ext'],
  variable: '--font-shop-monoton',
  display: 'swap',
  preload: false,
})
const vt323 = VT323({
  weight: '400',
  subsets: ['latin', 'latin-ext'],
  variable: '--font-shop-vt323',
  display: 'swap',
  preload: false,
})

/** The loaders, keyed by the ShopItem name of the font (= FONT_FAMILIES key). */
export const SEASON_FONT_FACES = {
  'Press Start 2P': pressStart,
  'Permanent Marker': permanentMarker,
  'Bungee': bungee,
  'Caveat': caveat,
  'Silkscreen': silkscreen,
  'Rubik Mono One': rubikMono,
  'Monoton': monoton,
  'VT323': vt323,
} as const

/** Every `--font-shop-*` class of the season fonts, for <html className>. */
export const SEASON_FONT_VARIABLES = Object.values(SEASON_FONT_FACES)
  .map((f) => f.variable)
  .join(' ')

const GENERIC: Record<keyof typeof SEASON_FONT_FACES, string> = {
  'Press Start 2P': 'monospace',
  'Permanent Marker': 'cursive',
  'Bungee': 'sans-serif',
  'Caveat': 'cursive',
  'Silkscreen': 'monospace',
  'Rubik Mono One': 'sans-serif',
  'Monoton': 'sans-serif',
  'VT323': 'monospace',
}

/**
 * The font-family for a season font straight from its loader, so it renders
 * even where the layout has not set the `--font-shop-*` variables. Returns
 * undefined for any other font name (use getFontFamily for those).
 */
export function seasonFontFamily(fontName?: string | null): string | undefined {
  if (!fontName || !(fontName in SEASON_FONT_FACES)) return undefined
  const key = fontName as keyof typeof SEASON_FONT_FACES
  return `${SEASON_FONT_FACES[key].style.fontFamily}, ${GENERIC[key]}`
}
