import { GG_RARITY, type GGRarity } from '@/components/gg'
import type { ShopItem } from '@/features/shop/types'

/** The repo's rarity keys map 1:1 onto the design system's rarity tape. */
export const RARITY_KEYS = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'limited'] as const

export function rarityKey(rarity: string): GGRarity {
  return (rarity in GG_RARITY ? rarity : 'common') as GGRarity
}

export const CATEGORY_LABELS: Record<string, string> = {
  all:           'Wszystko',
  avatar_frame:  'Ramki avatara',
  profile_theme: 'Motywy profilu',
  font:          'Czcionki',
  boost:         'Konsumable',
  consumable:    'Konsumable',
  cosmetic:      'Kosmetyki',
  title:         'Tytuły',
  unlock:        'Odblokowania',
  features:      'Funkcje',
}

export const SUPER_CATS = [
  { key: 'all',        label: 'Wszystko',   match: null },
  { key: 'funkcje',    label: 'Funkcje',    match: ['unlock', 'features'] },
  { key: 'profil',     label: 'Profil',     match: ['avatar_frame', 'profile_theme', 'font'] },
  { key: 'tytuły',     label: 'Tytuły',     match: ['title'] },
  { key: 'konsumable', label: 'Konsumable', match: ['boost', 'consumable'] },
] as const

export function superCatItems(key: string, items: ShopItem[]) {
  const sc = SUPER_CATS.find((s) => s.key === key)
  if (!sc || !sc.match) return items
  return items.filter((i) => (sc.match as readonly string[]).includes(i.category))
}

export function effectivePrice(item: ShopItem) {
  return item.onSale ? Math.round(item.price * (1 - item.salePercent / 100)) : item.price
}

export function isConsumable(item: ShopItem) {
  return item.itemType === 'consumable' || item.category === 'boost'
}

export function relativeTime(iso: string | null): string {
  if (!iso) return 'Nigdy'
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days === 0) return 'Dziś'
  if (days === 1) return 'Wczoraj'
  if (days < 7) return `${days} dni temu`
  if (days < 30) return `${Math.floor(days / 7)} tyg. temu`
  return `${Math.floor(days / 30)} mies. temu`
}
