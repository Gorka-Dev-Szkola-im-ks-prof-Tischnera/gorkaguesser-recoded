/* Guess-pin registry, kept free of React and CSS so seeds, API routes and
   server components can import it. The drawings live in components/guessPins.tsx,
   which re-exports everything here for the code that already imports it from
   there. */

export interface PinSpec {
  /** The decor's two colours: bright first, deep second. */
  tint: readonly [string, string]
}

/**
 * Every pin effect the app knows. The key IS the drawing, on purpose: there is
 * no `decor` field to point two entries at one renderer, because two pins that
 * differ only in hue are the mistake this class was built to avoid.
 * `ShopItem.pinEffect` stores the key.
 */
export const PINS: Record<string, PinSpec> = {
  compass: { tint: ['#fde68a', '#b45309'] },
  sonar:   { tint: ['#a5f3fc', '#0e7490'] },
  meteor:  { tint: ['#fdba74', '#b91c1c'] },

  /* Season "Plan lekcji". The second colour is a halo or underlay that keeps
     the drawing readable on the light floor plans and on dark cards alike. */
  kreda:      { tint: ['#fffdf4', '#2a4a39'] },
  cyrkiel:    { tint: ['#ffd02e', '#3d4249'] },
  kolba:      { tint: ['#8fd41f', '#2f4a08'] },
  koszykowka: { tint: ['#ff6b1a', '#7a2e0b'] },
  samolocik:  { tint: ['#fffdf7', '#2b4fc9'] },
  szostka:    { tint: ['#e5243b', '#fff8ec'] },
}

/** Every pin key the app knows, for seeds and admin tooling. */
export const PIN_KEYS = Object.keys(PINS)

export function getPin(effect?: string | null): PinSpec | null {
  if (!effect) return null
  return PINS[effect] ?? null
}

/** Shop data for the season pins, for the season seed (phase 3a). */
export interface SeasonPinEntry {
  pinEffect: string
  name: string
  icon: string
  description: string
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'
}

export const SEASON_PINS: readonly SeasonPinEntry[] = [
  { pinEffect: 'kreda',      name: 'Pinezka Kredowa',    icon: '🖍️', rarity: 'common',    description: 'Kółko kredą wokół strzału, jak przy tablicy.' },
  { pinEffect: 'cyrkiel',    name: 'Pinezka Cyrklowa',   icon: '📐', rarity: 'uncommon',  description: 'Cyrkiel wbity w strzał kreśli wokół niego okrąg.' },
  { pinEffect: 'kolba',      name: 'Pinezka Laborancka', icon: '⚗️', rarity: 'rare',      description: 'Przewrócona kolba i bulgocząca kałuża odczynnika.' },
  { pinEffect: 'koszykowka', name: 'Pinezka Za Trzy',    icon: '🏀', rarity: 'rare',      description: 'Strzał prosto w obręcz, siatka jeszcze się kołysze.' },
  { pinEffect: 'samolocik',  name: 'Pinezka Samolocik',  icon: '✈️', rarity: 'epic',      description: 'Papierowy samolocik krąży nad strzałem.' },
  { pinEffect: 'szostka',    name: 'Pinezka Na Szóstkę', icon: '🏅', rarity: 'legendary', description: 'Czerwona szóstka z plusem, podkreślona dwa razy.' },
]
