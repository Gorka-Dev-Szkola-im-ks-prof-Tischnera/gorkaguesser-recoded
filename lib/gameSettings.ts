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

export interface ModifierConfig {
  label: string
  description: string
  category: 'visual' | 'spatial'
  xpBoost: number
  coinsBoost: number
  coinCost: number   // per game (all rounds)
  icon: string       // lucide icon name
}

export const MODIFIERS: Record<ModifierKey, ModifierConfig> = {
  pixelated:    { label: 'Pikselowane',   category: 'visual',   xpBoost: 0.10, coinsBoost: 0.10, coinCost: 0,   icon: 'Grid2x2',         description: 'Obraz podzielony na duże piksele' },
  grayscale:    { label: 'Szarość',       category: 'visual',   xpBoost: 0.10, coinsBoost: 0.10, coinCost: 0,   icon: 'Contrast',        description: 'Panorama bez kolorów' },
  fog_of_war:   { label: 'Mgła Wojny',    category: 'visual',   xpBoost: 0.20, coinsBoost: 0.20, coinCost: 50,  icon: 'CloudFog',        description: 'Tylko środek jest widoczny' },
  cropped_view: { label: 'Kadr',          category: 'spatial',  xpBoost: 0.15, coinsBoost: 0.15, coinCost: 0,   icon: 'Crop',            description: 'Widoczny tylko wycinek panoramy' },
  zoomed_in:    { label: 'Zoom',          category: 'spatial',  xpBoost: 0.15, coinsBoost: 0.15, coinCost: 0,   icon: 'ZoomIn',          description: 'Mocno przybliżony widok' },
  mirror:       { label: 'Lustro',        category: 'spatial',  xpBoost: 0.20, coinsBoost: 0.20, coinCost: 0,   icon: 'FlipHorizontal',  description: 'Panorama odbita poziomo' },
  inverted:     { label: 'Inwersja',      category: 'visual',   xpBoost: 0.25, coinsBoost: 0.25, coinCost: 100, icon: 'SunMoon',         description: 'Odwrócone kolory' },
}

export const DEFAULT_SETTINGS: GameSettings = {
  rounds: 5,
  timePerRound: 60,
  gamemode: 'standard',
  modifiers: [],
}

export function calcModifierCost(modifiers: ModifierKey[], rounds: number): number {
  return modifiers.reduce((sum, m) => sum + MODIFIERS[m].coinCost, 0) * rounds
}

export function calcXpBoost(modifiers: ModifierKey[]): number {
  return modifiers.reduce((sum, m) => sum + MODIFIERS[m].xpBoost, 0)
}

export function calcCoinsBoost(modifiers: ModifierKey[]): number {
  return modifiers.reduce((sum, m) => sum + MODIFIERS[m].coinsBoost, 0)
}
