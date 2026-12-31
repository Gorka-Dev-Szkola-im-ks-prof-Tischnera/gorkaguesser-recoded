import type { ChestKind, JuiceKind } from '@/lib/redesign/gg3dModels'
import type { LootItem } from './types'

/** Categories that can be put on, one of each at a time (POST /api/shop/equip takes no others). */
const WORN = new Set(['avatar_frame', 'profile_theme', 'title', 'font', 'guess_pin', 'name_style'])
export const wearable = (item: { category: string }) => WORN.has(item.category)

/* ---------------------------------------------------------------- chests */

export type ChestTier = 'wood' | 'silver' | 'gold'
export const CHEST: Record<ChestTier, { kind: ChestKind; sprite: string; words: [string, string]; name: string; one: string; few: string; lots: string; open: string }> = {
  wood: { kind: 'chest-wood', sprite: 'a-chw', words: ['DREWNIANA', 'SKRZYNKA'], name: 'Drewniana skrzynka', one: 'drewniana skrzynka', few: 'drewniane skrzynki', lots: 'drewnianych skrzynek', open: 'Otwórz drewnianą' },
  silver: { kind: 'chest-silver', sprite: 'a-chs', words: ['SREBRNA', 'SKRZYNKA'], name: 'Srebrna skrzynka', one: 'srebrna skrzynka', few: 'srebrne skrzynki', lots: 'srebrnych skrzynek', open: 'Otwórz srebrną' },
  gold: { kind: 'chest-gold', sprite: 'a-chg', words: ['ZŁOTA', 'SKRZYNKA'], name: 'Złota skrzynka', one: 'złota skrzynka', few: 'złote skrzynki', lots: 'złotych skrzynek', open: 'Otwórz złotą' },
}
export const tierOf = (key: string | null | undefined): ChestTier => (key === 'silver' || key === 'gold' ? key : 'wood')

/** Which chest an item is, or null. Only some payloads carry `chestTierKey`; the names are the ones of prisma/chestSeed.ts. */
export function chestIn(item: Pick<LootItem, 'name' | 'category' | 'chestTierKey'>): ChestTier | null {
  if (item.chestTierKey) return tierOf(item.chestTierKey)
  if (item.category !== 'consumable' || !/skrzynk/i.test(item.name)) return null
  return /z[łl]ot/i.test(item.name) ? 'gold' : /srebr/i.test(item.name) ? 'silver' : 'wood'
}

/* ---------------------------------------------------------------- juices: the boosts of prisma/shopSeed.ts as cartons */

export interface Juice {
  kind: JuiceKind
  sprite: string
  /** what it makes more of, and how many times more; null when the item does not say it */
  field: 'xp' | 'coins'
  times: number | null
  minutes: number | null
  words: string[]
}

const JUICES: Record<JuiceKind, Omit<Juice, 'times' | 'minutes'> & { times: number; minutes: number }> = {
  xp: { kind: 'xp', sprite: 'a-pxp', field: 'xp', times: 2, minutes: 20, words: ['SOK Z XP'] },
  coins: { kind: 'coins', sprite: 'a-pco', field: 'coins', times: 1.5, minutes: 20, words: ['SOK', 'Z MONET'] },
  free: { kind: 'free', sprite: 'a-pfr', field: 'xp', times: 1.5, minutes: 5, words: ['DARMOWY', 'SOK'] },
}

/** For a boost nobody has seeded and nobody describes. */
export const SOME_JUICE: Juice = { ...JUICES.xp, times: null, minutes: null, words: ['BOOST'] }

/**
 * The carton for a boost, or null when the item is not one. The boost columns of ShopItem win when the payload has them. Without them the
 * three seeded boosts are known by name, as in app/api/boost/activate; any other says nothing about its rate and time until it is drunk.
 */
export function juiceIn(item: Pick<LootItem, 'name' | 'category' | 'boostKind' | 'boostMultiplier' | 'boostDurationMs'>): Juice | null {
  const name = item.name.toLowerCase()
  const seeded = name.includes('darmowy xp boost') ? JUICES.free : /xp boost [x×]2/.test(name) ? JUICES.xp : /coins? boost/.test(name) ? JUICES.coins : null
  const told = { times: item.boostMultiplier ?? null, minutes: item.boostDurationMs ? Math.round(item.boostDurationMs / 60_000) : null }
  if (seeded) return { ...seeded, times: told.times ?? seeded.times, minutes: told.minutes ?? seeded.minutes }
  if (item.category !== 'boost') return null
  return { ...(item.boostKind === 'coins' || (!item.boostKind && /monet/.test(name)) ? JUICES.coins : JUICES.xp), ...told }
}
