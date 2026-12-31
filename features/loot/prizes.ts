import { money } from '@/components/redesign/Island'
import type { PendingChest } from '@/features/chests/chestStore'
import type { UnlockedReward } from '@/lib/apiTypes'
import { handleLevelUp, xpForLevel } from '@/lib/levelUtils'
import type { GG3DReward } from '@/lib/redesign/gg3d'
import { JUICE, LOOT } from '@/lib/redesign/gg3dModels'
import { CHEST, chestIn, juiceIn, tierOf } from './goods'
import type { LootItem } from './types'
import { luck, times, whatItIs } from './words'

/** One thing that comes out of a chest, a parcel or a new level. */
export interface Prize {
  kind: 'coins' | 'gems' | 'xp' | 'item'
  name: string
  /** one line under the name: how lucky it is, what it is, how far to the next level */
  note: string
  /** what the big letters and the slot say: "+45", "×1", "NOWE" */
  value: string
  amount: number
  /** how the scene shows it. With an empty `model` the page puts the picture there itself */
  reward: GG3DReward
  /** its own picture among the sprites, otherwise ItemArt draws `item` */
  sprite: string | null
  item: Thing | null
}

/** A thing as it comes with a reward: everything but its number. */
type Thing = Omit<LootItem, 'id'>

type Look = Pick<Prize, 'value' | 'reward' | 'sprite'>

const RGB: Record<string, string> = { uncommon: '#8fd41f', rare: '#22c9e0', epic: '#7b2ff2', legendary: '#ffd02e', limited: '#ffd02e' }
const SOUND: Record<string, string> = { epic: 'drop3', legendary: 'drop3', limited: 'drop3' }
const PARCEL: Look = { value: 'NOWE', reward: { model: 'gift', size: 1.1, turn: -20, rgb: '#22c9e0', snd: 'drop2' }, sprite: 'a-gift' }

/** What stacks says how many came, what is owned once says it is new. */
function lookOf(item: Thing): Look {
  const chest = chestIn(item)
  if (chest) return { value: '×1', reward: { ...LOOT.chest, model: CHEST[chest].kind }, sprite: CHEST[chest].sprite }
  const juice = juiceIn(item)
  if (juice) return { value: '×1', reward: { ...LOOT.juice, model: `juice-${juice.kind}`, tex: JUICE[juice.kind].labels }, sprite: juice.sprite }
  if (item.frameEffect === 'gold') return { value: 'NOWE', reward: LOOT.frame, sprite: 'frm-gold' }
  return { value: 'NOWE', reward: { model: '', rgb: RGB[item.rarity ?? ''], snd: SOUND[item.rarity ?? ''] ?? 'drop2' }, sprite: null }
}

function noteOf(item: Thing): string {
  if (chestIn(item)) return 'Otworzysz ją w ekwipunku'
  const juice = juiceIn(item)
  if (juice) return juice.times && juice.minutes ? `${times(juice.times)} ${juice.field === 'xp' ? 'XP' : 'monet'} przez ${juice.minutes} minut` : 'Wypijesz go w ekwipunku'
  return whatItIs(item.category, item.rarity)
}

export const itemPrize = (item: Thing): Prize => ({ kind: 'item', name: item.name, note: noteOf(item), amount: 1, item, ...lookOf(item) })

/** A thing nobody can say more about than its name: it stays in the wrapping. */
export const parcelPrize = (name: string, note = 'Znajdziesz to w ekwipunku'): Prize => ({ kind: 'item', name, note, amount: 1, item: null, ...PARCEL })

const ALWAYS = { wood: 'Zawsze w drewnianej', silver: 'Zawsze w srebrnej', gold: 'Zawsze w złotej' }

/**
 * The rolled loot in the order it comes out: what is always inside first, then the luck (lib/chestRoll.ts).
 * `at` is where the player stands before it is paid, for "Do poziomu 41 brakuje 280"; `looks` are the things among it, by their id.
 */
export function dropPrizes(chest: PendingChest, at: { level: number; experience: number }, looks: Record<number, LootItem>): Prize[] {
  let { level, experience } = at
  return chest.drops.map((d, k) => {
    if (d.kind === 'item') {
      const look = d.itemId === null ? undefined : looks[d.itemId]
      // the looks come later than the show starts: a parcel flies out, the list and the tray say what was in it
      return look ? { ...itemPrize(look), reward: PARCEL.reward } : parcelPrize(d.label ?? 'Coś do ekwipunku', luck(d.rarity) || undefined)
    }
    const value = `+${money(d.amount)}`
    if (d.kind === 'xp') {
      const up = handleLevelUp(level, experience, d.amount)
      level = up.newLevel
      experience = up.newXP
      const note = up.levelsGained ? `Awans na poziom ${level}!` : `Do poziomu ${level + 1} brakuje ${money(xpForLevel(level) - experience)}`
      return { kind: 'xp', name: 'Doświadczenie', note, value, amount: d.amount, reward: LOOT.xp, sprite: 'a-xp', item: null }
    }
    const streak = d.label?.startsWith('Seria ') ? `Za serię ${d.label.slice(6)}` : ''
    const luckyName = d.label && !/^(Monety|Gemy)$/.test(d.label) ? d.label : ''
    const always = k === 0 ? ALWAYS[tierOf(chest.tierKey)] : ''
    if (d.kind === 'gems') return { kind: 'gems', name: 'Gemy', note: streak || always || luck(d.rarity), value, amount: d.amount, reward: LOOT.gems, sprite: 'ic-gem', item: null }
    const bonus = chest.bonusPct ? `W tym +${chest.bonusPct}% za serię` : ''
    return { kind: 'coins', name: 'Monety', note: bonus || luckyName || always || 'I jeszcze trochę', value, amount: d.amount, reward: LOOT.coins, sprite: 'ic-coin', item: null }
  })
}

/** What a level of the pass gives. */
export function levelPrize(r: UnlockedReward): Prize {
  const from = `Za poziom ${r.level}`
  if (r.rewardType === 'coins') return { kind: 'coins', name: 'Monety', note: from, value: `+${money(r.rewardValue)}`, amount: r.rewardValue, reward: LOOT.coins, sprite: 'ic-coin', item: null }
  if (r.rewardType === 'gems') return { kind: 'gems', name: 'Gemy', note: from, value: `+${money(r.rewardValue)}`, amount: r.rewardValue, reward: LOOT.gems, sprite: 'ic-gem', item: null }
  return r.item ? itemPrize(r.item) : parcelPrize(r.name, from)
}
