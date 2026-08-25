/**
 * Purchasable cosmetic fonts.
 *
 * The families are unchanged — players bought these exact typefaces — but they
 * now resolve through the CSS variables that `next/font/google` defines in the
 * root layout instead of a blocking <link> to fonts.googleapis.com, which the
 * `font-src 'self'` CSP in next.config.ts does not allow. Each entry keeps a
 * literal family name as the second fallback so the text still renders if the
 * variable is ever missing.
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
}

export function getFontFamily(fontName?: string | null): string | undefined {
  if (!fontName) return undefined
  return FONT_FAMILIES[fontName]
}
