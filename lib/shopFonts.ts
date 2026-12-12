/**
 * Purchasable cosmetic fonts.
 *
 * The families are unchanged — players bought these exact typefaces — but they
 * now resolve through the CSS variables that `next/font/google` defines in the
 * root layout instead of a blocking <link> to fonts.googleapis.com, which the
 * `font-src 'self'` CSP in next.config.ts does not allow. Each entry keeps a
 * literal family name as the second fallback so the text still renders if the
 * variable is ever missing.
 *
 * Plain strings only: seeds and the socket server import this file. The
 * season fonts' loaders live in lib/shopFontFaces.ts (React side only).
 */
export const FONT_FAMILIES: Record<string, string> = {
  'Rajdhani':         "var(--font-shop-rajdhani), 'Rajdhani', sans-serif",
  'Orbitron':         "var(--font-shop-orbitron), 'Orbitron', sans-serif",
  'Crimson Pro':      "var(--font-shop-crimson), 'Crimson Pro', serif",
  'Exo 2':            "var(--font-shop-exo2), 'Exo 2', sans-serif",
  'Cinzel':           "var(--font-shop-cinzel), 'Cinzel', serif",
  'Share Tech Mono':  "var(--font-shop-sharetech), 'Share Tech Mono', monospace",
  'Playfair Display': "var(--font-shop-playfair), 'Playfair Display', serif",
  'Space Grotesk':    "var(--font-space-grotesk), 'Space Grotesk', sans-serif",
  'Nunito':           "var(--font-shop-nunito), 'Nunito', sans-serif",
  'Bebas Neue':       "var(--font-shop-bebas), 'Bebas Neue', cursive",
  'Dancing Script':   "var(--font-shop-dancing), 'Dancing Script', cursive",
  'Fira Code':        "var(--font-shop-fira), 'Fira Code', monospace",

  /* Season "Plan lekcji". The family name sits INSIDE var() as its fallback:
     a var() with no fallback whose variable is unset makes the whole
     declaration invalid, and the text would silently inherit the page font.
     Loaders: lib/shopFontFaces.ts (preload: false, display: swap). */
  'Press Start 2P':   "var(--font-shop-pressstart, 'Press Start 2P'), monospace",
  'Permanent Marker': "var(--font-shop-marker, 'Permanent Marker'), 'Arial Black', sans-serif",
  'Bungee':           "var(--font-shop-bungee, 'Bungee'), sans-serif",
  'Caveat':           "var(--font-shop-caveat, 'Caveat'), cursive",
  'Silkscreen':       "var(--font-shop-silkscreen, 'Silkscreen'), monospace",
  'Rubik Mono One':   "var(--font-shop-rubikmono, 'Rubik Mono One'), sans-serif",
  'Monoton':          "var(--font-shop-monoton, 'Monoton'), sans-serif",
  'VT323':            "var(--font-shop-vt323, 'VT323'), monospace",
}

export function getFontFamily(fontName?: string | null): string | undefined {
  if (!fontName) return undefined
  return FONT_FAMILIES[fontName]
}

/** A season font, for the seed and the shop card. `name` is the ShopItem name. */
export interface SeasonFont {
  name: string
  /** One Polish line for the shop card. */
  blurb: string
  /** Suggested rarity, for the seed. */
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'
  /**
   * True when the face itself has the Polish letters (ą ć ę ł ń ó ś ź ż).
   * False means Google only ships the basic Latin set and those letters are
   * drawn by the fallback font, which the shop card should not hide.
   */
  polish: boolean
  /**
   * Shown as a label (caps, small sizes): pixel and display faces that turn
   * to mush in a long sentence. A profile h1 is fine; a chat line is not.
   */
  displayOnly: boolean
}

export const SEASON_FONTS: readonly SeasonFont[] = [
  { name: 'Press Start 2P',   blurb: 'Pikselowe litery prosto z automatu do gier.', rarity: 'rare', polish: true, displayOnly: true },
  { name: 'Permanent Marker', blurb: 'Gruby marker, którym podpisuje się zeszyty.', rarity: 'uncommon', polish: false, displayOnly: false },
  { name: 'Bungee',           blurb: 'Szyld nad szkolnym sklepikiem.', rarity: 'uncommon', polish: true, displayOnly: true },
  { name: 'Caveat',           blurb: 'Odręczne pismo, jak notatka na marginesie.', rarity: 'common', polish: true, displayOnly: false },
  { name: 'Silkscreen',       blurb: 'Mały piksel z ekranu kalkulatora.', rarity: 'uncommon', polish: true, displayOnly: true },
  { name: 'Rubik Mono One',   blurb: 'Szerokie, ciężkie litery jak z plakatu na apel.', rarity: 'rare', polish: true, displayOnly: true },
  { name: 'Monoton',          blurb: 'Neonowe rurki z lat osiemdziesiątych.', rarity: 'epic', polish: true, displayOnly: true },
  { name: 'VT323',            blurb: 'Zielony terminal z pracowni komputerowej.', rarity: 'common', polish: true, displayOnly: false },
]
