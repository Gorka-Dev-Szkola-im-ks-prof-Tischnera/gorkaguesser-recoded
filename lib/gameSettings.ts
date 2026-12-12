export interface GameSettings {
  rounds: number
  timePerRound: number   // seconds; 0 = unlimited
  gamemode: 'standard' | 'no_move' | 'no_zoom' | 'no_move_no_zoom'
  modifiers: ModifierKey[]
}

export type ModifierKey =
  | 'pixelated'
  | 'grayscale'
  | 'fog_of_war'
  | 'cropped_view'
  | 'zoomed_in'
  | 'mirror'
  | 'inverted'
  | 'tighter_guess'

export interface ModifierConfig {
  label: string
  description: string
  category: 'visual' | 'spatial'
  xpBoost: number
  coinsBoost: number
  gemsBoost: number
  coinCost: 0
  icon: string
}

export const MODIFIERS: Record<ModifierKey, ModifierConfig> = {
  pixelated:    { label: 'Pikselowane', category: 'visual',  xpBoost: 0.10, coinsBoost: 0.10, gemsBoost: 0, coinCost: 0, icon: 'Grid2x2',        description: 'Obraz podzielony na duże piksele' },
  grayscale:    { label: 'Szarość',     category: 'visual',  xpBoost: 0.10, coinsBoost: 0.10, gemsBoost: 0, coinCost: 0, icon: 'Contrast',       description: 'Panorama bez kolorów' },
  fog_of_war:   { label: 'Mgła Wojny',  category: 'visual',  xpBoost: 0.20, coinsBoost: 0.20, gemsBoost: 0, coinCost: 0, icon: 'CloudFog',       description: 'Tylko środek jest widoczny' },
  cropped_view: { label: 'Kadr',        category: 'spatial', xpBoost: 0.15, coinsBoost: 0.15, gemsBoost: 0, coinCost: 0, icon: 'Crop',           description: 'Widoczny tylko wycinek panoramy' },
  zoomed_in:    { label: 'Zoom',        category: 'spatial', xpBoost: 0.15, coinsBoost: 0.15, gemsBoost: 0, coinCost: 0, icon: 'ZoomIn',         description: 'Mocno przybliżony widok' },
  mirror:        { label: 'Lustro',        category: 'spatial', xpBoost: 0.20, coinsBoost: 0.20, gemsBoost: 0, coinCost: 0, icon: 'FlipHorizontal', description: 'Panorama odbita poziomo' },
  inverted:      { label: 'Inwersja',      category: 'visual',  xpBoost: 0.25, coinsBoost: 0.25, gemsBoost: 0, coinCost: 0, icon: 'SunMoon',        description: 'Odwrócone kolory' },
  tighter_guess: { label: 'Precyzja',      category: 'spatial', xpBoost: 0.20, coinsBoost: 0.20, gemsBoost: 0, coinCost: 0, icon: 'Crosshair',      description: 'Strefa 500 pkt zwężona do 15 px' },
}

export type RestrictionKey = 'none' | 'no_zoom' | 'no_move' | 'no_move_no_zoom'

// Gem bonuses come from game mode (restriction + time), not modifiers
export function calcGemsBoostFromRestriction(restriction: string): number {
  const map: Record<string, number> = { none: 0, no_zoom: 0.20, no_move: 0.25, no_move_no_zoom: 0.50 }
  return map[restriction] ?? 0
}

export function calcGemsBoostFromTime(timePerRound: number): number {
  if (timePerRound <= 0) return 0  // unlimited
  if (timePerRound <= 15) return 0.50
  if (timePerRound <= 30) return 0.30
  if (timePerRound <= 45) return 0.15
  return 0
}

/**
 * Slack, in seconds, that the server adds to a solo round's time limit before
 * it scores a guess as timed out. The limit is measured on the server from the
 * moment the round's panorama was handed out, so this covers the image
 * download, the intro curtain and the guess request's own round trip; the
 * client clock only starts once the panorama is on screen.
 */
export const SOLO_TIME_GRACE_S = 8

/** The latest a solo guess may arrive, in ms after the round was handed out. */
export function soloRoundDeadlineMs(timePerRound: number): number | null {
  if (timePerRound <= 0) return null
  return (timePerRound + SOLO_TIME_GRACE_S) * 1000
}

export const DEFAULT_SETTINGS: GameSettings = {
  rounds: 5,
  timePerRound: 60,
  gamemode: 'standard',
  modifiers: [],
}

export function calcXpBoost(modifiers: ModifierKey[]): number {
  return modifiers.reduce((sum, m) => sum + MODIFIERS[m].xpBoost, 0)
}

export function calcCoinsBoost(modifiers: ModifierKey[]): number {
  return modifiers.reduce((sum, m) => sum + MODIFIERS[m].coinsBoost, 0)
}
