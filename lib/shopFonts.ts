export const FONT_FAMILIES: Record<string, string> = {
  'Rajdhani':         "'Rajdhani', sans-serif",
  'Orbitron':         "'Orbitron', sans-serif",
  'Crimson Pro':      "'Crimson Pro', serif",
  'Exo 2':            "'Exo 2', sans-serif",
  'Cinzel':           "'Cinzel', serif",
  'Share Tech Mono':  "'Share Tech Mono', monospace",
  'Playfair Display': "'Playfair Display', serif",
  'Space Grotesk':    "'Space Grotesk', sans-serif",
  'Nunito':           "'Nunito', sans-serif",
  'Bebas Neue':       "'Bebas Neue', cursive",
  'Dancing Script':   "'Dancing Script', cursive",
  'Fira Code':        "'Fira Code', monospace",
}

export function getFontFamily(fontName?: string | null): string | undefined {
  if (!fontName) return undefined
  return FONT_FAMILIES[fontName]
}
