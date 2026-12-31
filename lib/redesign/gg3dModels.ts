import type { GG3DReward } from './gg3d'

const M = (name: string) => `/gg/r/models/${name}.json`
const L = (name: string): [string, string] => [`/gg/r/models/label-${name}.webp`, `/gg/r/models/label-${name}-side.webp`]

/** Every model the live scenes can load. */
export const MODELS = {
  coin: M('coin'), gem: M('gem'), xp: M('xp'), flower: M('flower'), 'frame-gold': M('frame-gold'),
  'juice-xp': M('juice-xp'), 'juice-coins': M('juice-coins'), 'juice-free': M('juice-free'),
  'chest-wood': M('chest-wood'), 'chest-silver': M('chest-silver'), 'chest-gold': M('chest-gold'), gift: M('gift'),
} as const

export type ChestKind = 'chest-wood' | 'chest-silver' | 'chest-gold' | 'gift' | 'none'
export type JuiceKind = 'xp' | 'coins' | 'free'

/** How each kind of loot is shown when it comes out. Anything without a model of its own can use `flower` (a sticker) for now. */
export const LOOT: Record<'coins' | 'gems' | 'xp' | 'sticker' | 'frame' | 'juice' | 'chest', GG3DReward> = {
  coins: { model: 'coin', up: 90, snd: 'drop1' },
  gems: { model: 'gem', size: 0.92, rgb: '#22c9e0', snd: 'drop2' },
  xp: { model: 'xp', rgb: '#7b2ff2', snd: 'xp' },
  sticker: { model: 'flower', rgb: '#22c9e0', snd: 'drop2' },
  frame: { model: 'frame-gold', size: 1.1, rgb: '#7b2ff2', snd: 'drop3' },
  juice: { model: 'juice-xp', tex: L('xp'), size: 1.12, turn: -20, rgb: '#8fd41f', snd: 'drop2' },
  chest: { model: 'chest-silver', size: 1.15, turn: -26, rgb: '#22c9e0', snd: 'drop2' },
}

/** The three cartons: colour of the burst, of the juice in the straw, printed sides. */
export const JUICE: Record<JuiceKind, { rgb: [number, number, number]; liquid: string; labels: [string, string]; hero: string; heroUp: number }> = {
  xp: { rgb: [0.56, 0.83, 0.12], liquid: '#6a1fe6', labels: L('xp'), hero: M('xp'), heroUp: 0 },
  coins: { rgb: [1, 0.24, 0.6], liquid: '#ff9d12', labels: L('coins'), hero: M('coin'), heroUp: 90 },
  free: { rgb: [1, 0.82, 0.18], liquid: '#5fb30c', labels: L('free'), hero: M('xp'), heroUp: 0 },
}
