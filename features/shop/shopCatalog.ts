import { GG_RARITY } from '@/components/gg'
import { EQUIPPABLE_CATEGORIES } from '@/lib/equipCategory'
import { plural } from '@/lib/mapCoverage'
import type { ShopItem } from '@/features/shop/types'
import { isSellableCategory } from '@/lib/chatStickers'

/*
 * The shop's catalogue rules: tabs, labels, rarity, sorting and the small
 * wording helpers. Pure, no React.
 */

// ── Rarity ──────────────────────────────────────────────────────────────────

/** Low to high. There are no exclusives any more, so no "limited" tier. */
export const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const
export type Rarity = (typeof RARITY_ORDER)[number]

/** A stored rarity, folded onto the five tiers ('limited' became 'legendary'). */
export function rarityKey(rarity: string): Rarity {
  if (rarity === 'limited') return 'legendary'
  return (RARITY_ORDER as readonly string[]).includes(rarity) ? (rarity as Rarity) : 'common'
}

export function rarityRank(rarity: string): number {
  return RARITY_ORDER.indexOf(rarityKey(rarity))
}

/** Label and colours, the same tape the season pass and the rest of the app use. */
export function rarityStyle(rarity: string): { label: string; bg: string; ink: string } {
  const r = GG_RARITY[rarityKey(rarity)]
  return { label: r.label, bg: r.bg, ink: r.ink }
}

// ── Tabs ────────────────────────────────────────────────────────────────────

export type ShopTabKey =
  | 'wszystko' | 'ramki' | 'tagi' | 'nicki' | 'czcionki' | 'motywy' | 'pinezki' | 'naklejki' | 'skrzynki' | 'zestawy'

export interface ShopTab {
  key: ShopTabKey
  label: string
  /** Item categories on this tab; null = every category; [] = not an item tab (bundles). */
  categories: readonly string[] | null
}

const ALL_SHOP_TABS: readonly ShopTab[] = [
  { key: 'wszystko', label: 'Wszystko', categories: null },
  { key: 'ramki', label: 'Ramki', categories: ['avatar_frame'] },
  { key: 'tagi', label: 'Tagi', categories: ['title'] },
  { key: 'nicki', label: 'Nicki', categories: ['name_style'] },
  { key: 'czcionki', label: 'Czcionki', categories: ['font'] },
  { key: 'motywy', label: 'Motywy', categories: ['profile_theme'] },
  { key: 'pinezki', label: 'Pinezki', categories: ['guess_pin'] },
  { key: 'naklejki', label: 'Naklejki', categories: ['sticker'] },
  { key: 'skrzynki', label: 'Skrzynki i boosty', categories: ['consumable', 'boost', 'unlock'] },
  { key: 'zestawy', label: 'Zestawy', categories: [] },
]

/** The tabs on show: an item tab whose every category is not sold yet (chat stickers before CHAT_STICKERS_LIVE) is left out. */
export const SHOP_TABS: readonly ShopTab[] = ALL_SHOP_TABS.filter(
  (t) => t.categories === null || t.categories.length === 0 || t.categories.some(isSellableCategory),
)

export function tabItems(tab: ShopTab, items: ShopItem[]): ShopItem[] {
  if (tab.categories === null) return items
  return items.filter((i) => tab.categories!.includes(i.category))
}

/** One item's kind, as a short label on a card. */
export function categoryLabel(item: Pick<ShopItem, 'category' | 'name'>): string {
  switch (item.category) {
    case 'avatar_frame': return 'Ramka'
    case 'profile_theme': return 'Motyw profilu'
    case 'title': return 'Tag'
    case 'name_style': return 'Styl nicku'
    case 'font': return 'Czcionka nicku'
    case 'guess_pin': return 'Pinezka'
    case 'sticker': return 'Naklejka'
    case 'boost': return 'Boost'
    case 'unlock': return 'Odblokowanie'
    case 'consumable': return /skrzyn/i.test(item.name) ? 'Skrzynka' : 'Zużywalny'
    default: return 'Przedmiot'
  }
}

// ── Item helpers ────────────────────────────────────────────────────────────

export function effectivePrice(item: Pick<ShopItem, 'onSale' | 'price' | 'salePercent'>): number {
  return item.onSale ? Math.round(item.price * (1 - item.salePercent / 100)) : item.price
}

export function isConsumable(item: Pick<ShopItem, 'itemType' | 'category'>): boolean {
  return item.itemType === 'consumable' || item.category === 'boost'
}

/** Can be worn (frame, theme, tag, font, pin, nick style). Stickers are owned, never worn. */
export function isEquippable(category: string): boolean {
  return EQUIPPABLE_CATEGORIES.includes(category)
}

/** Owning it once is the end of it (every cosmetic and unlock). */
export function isOneOff(item: Pick<ShopItem, 'itemType' | 'category'>): boolean {
  return !isConsumable(item)
}

export function requirementLabels(item: ShopItem): string[] {
  const out: string[] = []
  if (item.requiredLevel > 0) out.push(`Poziom ${item.requiredLevel}`)
  if (item.requiredGamesPlayed > 0) out.push(`${item.requiredGamesPlayed} ${plural(item.requiredGamesPlayed, 'gra', 'gry', 'gier')}`)
  if (item.requiredTotalScore > 0) out.push(`${item.requiredTotalScore.toLocaleString('pl-PL')} pkt`)
  if (item.requiredDailyStreak > 0) out.push(`Seria ${item.requiredDailyStreak} ${plural(item.requiredDailyStreak, 'dzień', 'dni', 'dni')}`)
  if (item.requiredAccountAgeDays > 0) out.push(`Konto ${item.requiredAccountAgeDays}+ dni`)
  return out
}

// ── Rotation wording ────────────────────────────────────────────────────────

/** "Wraca jutro" / "Wraca za ~6 dni" / "Wraca później". */
export function returnLabel(item: Pick<ShopItem, 'returnsInDays'>): string {
  const n = item.returnsInDays
  if (n == null) return 'Wraca później'
  if (n <= 1) return 'Wraca jutro'
  return `Wraca za ~${n} dni`
}

/**
 * For an item on today's rotating shelf: "Ostatni dzień" when it leaves at the
 * next rotation, "Jeszcze N dni" otherwise, null when it stays a while.
 */
export function leavesLabel(item: Pick<ShopItem, 'leavesAt' | 'rotation'>, resetAt: string): string | null {
  if (item.rotation !== 'dzis' || !item.leavesAt) return null
  const leaves = new Date(item.leavesAt).getTime()
  const reset = new Date(resetAt).getTime()
  if (!Number.isFinite(leaves) || !Number.isFinite(reset)) return null
  if (leaves <= reset + 60_000) return 'Ostatni dzień'
  const days = Math.ceil((leaves - Date.now()) / 86_400_000)
  return `Jeszcze ${days} ${plural(days, 'dzień', 'dni', 'dni')}`
}

// ── Sorting and filtering ───────────────────────────────────────────────────

export type SortKey = 'polecane' | 'cena-rosnaco' | 'cena-malejaco' | 'rzadkosc' | 'nowe'

export const SORTS: readonly { key: SortKey; label: string }[] = [
  { key: 'polecane', label: 'Polecane' },
  { key: 'cena-rosnaco', label: 'Cena: od najniższej' },
  { key: 'cena-malejaco', label: 'Cena: od najwyższej' },
  { key: 'rzadkosc', label: 'Rzadkość' },
  { key: 'nowe', label: 'Nowe' },
]

export type OwnFilter = 'wszystkie' | 'do-kupienia' | 'posiadane' | 'zalozone'

export const OWN_FILTERS: readonly { key: OwnFilter; label: string }[] = [
  { key: 'wszystkie', label: 'Wszystkie' },
  { key: 'do-kupienia', label: 'Do kupienia' },
  { key: 'posiadane', label: 'Posiadane' },
  { key: 'zalozone', label: 'Założone' },
]

export function matchesOwnFilter(item: ShopItem, filter: OwnFilter): boolean {
  switch (filter) {
    case 'wszystkie': return true
    case 'do-kupienia': return !(item.owned && isOneOff(item))
    case 'posiadane': return item.owned
    case 'zalozone': return item.isEquipped
  }
}

export function matchesSearch(item: ShopItem, query: string): boolean {
  const q = query.trim().toLocaleLowerCase('pl-PL')
  if (!q) return true
  return (
    item.name.toLocaleLowerCase('pl-PL').includes(q) ||
    item.description.toLocaleLowerCase('pl-PL').includes(q) ||
    categoryLabel(item).toLocaleLowerCase('pl-PL').includes(q)
  )
}

/**
 * Coins and gems are different money, so a price sort never mixes them:
 * coin items come first, then gem items, each in price order.
 */
function priceKey(item: ShopItem): [number, number] {
  return [item.currency === 'gems' ? 1 : 0, effectivePrice(item)]
}

function recommendedWeight(item: ShopItem): number {
  if (item.isDailyFree && !item.dailyFreeClaimed) return 0
  if (item.owned && isOneOff(item)) return 3
  if (item.isLocked) return 2
  return 1
}

export function sortItems(items: ShopItem[], sort: SortKey): ShopItem[] {
  const list = [...items]
  const byName = (a: ShopItem, b: ShopItem) => a.name.localeCompare(b.name, 'pl')
  switch (sort) {
    case 'cena-rosnaco':
    case 'cena-malejaco': {
      const dir = sort === 'cena-rosnaco' ? 1 : -1
      return list.sort((a, b) => {
        const [ca, pa] = priceKey(a)
        const [cb, pb] = priceKey(b)
        return ca - cb || (pa - pb) * dir || byName(a, b)
      })
    }
    case 'rzadkosc':
      return list.sort((a, b) => rarityRank(b.rarity) - rarityRank(a.rarity) || byName(a, b))
    case 'nowe':
      return list.sort((a, b) =>
        Number(b.isNew) - Number(a.isNew) ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() ||
        b.id - a.id,
      )
    case 'polecane':
    default:
      return list.sort((a, b) =>
        recommendedWeight(a) - recommendedWeight(b) ||
        Number(b.isNew) - Number(a.isNew) ||
        Number(b.onSale) - Number(a.onSale) ||
        rarityRank(b.rarity) - rarityRank(a.rarity) ||
        byName(a, b),
      )
  }
}

/** "1 200" with a thin non-breaking space, the Polish way. */
export function fmt(n: number): string {
  return n.toLocaleString('pl-PL')
}
