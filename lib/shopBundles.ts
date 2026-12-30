/**
 * Shop bundles ("Zestawy"): a few season cosmetics that belong together, sold
 * as one purchase at a discount.
 *
 * The list is static. Items are referenced by what identifies them in the
 * catalogs (a frame by its frameEffect, a pin by its pinEffect, a theme or a
 * font by its ShopItem name), not by database id, so the list survives a
 * re-seed. A bundle whose items are not all for sale (seed not run yet, an item
 * hidden by an admin, their season over) is simply not offered.
 *
 * Pricing, always computed on the server (POST /api/shop/bundle):
 *   - only the items the player does not own yet are bought and charged,
 *   - the price is each missing item's base price, summed per currency
 *     (a bundle can cost coins and gems at once),
 *   - BUNDLE_DISCOUNT_PERCENT comes off when at least two items are missing;
 *     with one missing there is nothing to bundle and it costs what it costs.
 * Bundles ignore the daily rotation and the daily sales: they are always on
 * offer, at their own fixed discount.
 *
 * Plain data and pure functions: no database, no React.
 */

import { isSellableCategory } from '@/lib/chatStickers'

export const BUNDLE_DISCOUNT_PERCENT = 20

export type BundleCategory = 'avatar_frame' | 'profile_theme' | 'guess_pin' | 'font' | 'title' | 'name_style' | 'sticker'

export interface BundleItemRef {
  category: BundleCategory
  /** frameEffect, pinEffect, nameEffect or stickerId for those categories; the ShopItem name otherwise. */
  key: string
}

export interface ShopBundle {
  /** Stable id for the API. */
  id: string
  name: string
  description: string
  icon: string
  items: readonly BundleItemRef[]
}

export const SHOP_BUNDLES: readonly ShopBundle[] = [
  {
    id: 'chemik',
    name: 'Zestaw Chemika',
    description: 'Kolba na awatarze, pracownia w tle i odczynnik rozlany na mapie.',
    icon: '🧪',
    items: [
      { category: 'avatar_frame', key: 'kolba' },
      { category: 'profile_theme', key: 'Pracownia chemiczna' },
      { category: 'guess_pin', key: 'kolba' },
    ],
  },
  {
    id: 'sportowiec',
    name: 'Zestaw Sportowca',
    description: 'Kosz wokół awatara, boisko w tle i rzut za trzy na mapie.',
    icon: '🏀',
    items: [
      { category: 'avatar_frame', key: 'koszykowka' },
      { category: 'profile_theme', key: 'Boisko' },
      { category: 'guess_pin', key: 'koszykowka' },
    ],
  },
  {
    id: 'pilot',
    name: 'Zestaw Pilota',
    description: 'Papierowy samolocik wszędzie: na awatarze, na mapie świata i nad strzałem.',
    icon: '✈️',
    items: [
      { category: 'avatar_frame', key: 'samolocik' },
      { category: 'profile_theme', key: 'Mapa świata' },
      { category: 'guess_pin', key: 'samolocik' },
    ],
  },
  {
    id: 'geometra',
    name: 'Zestaw Geometry',
    description: 'Cyrkiel na awatarze i na mapie, a w tle zeszyt w kratkę.',
    icon: '📐',
    items: [
      { category: 'avatar_frame', key: 'cyrkiel' },
      { category: 'profile_theme', key: 'Zeszyt w kratkę' },
      { category: 'guess_pin', key: 'cyrkiel' },
    ],
  },
  {
    id: 'tablica',
    name: 'Zestaw Tablicowy',
    description: 'Tablica wokół awatara, tablica w tle i kółko kredą na mapie.',
    icon: '🟩',
    items: [
      { category: 'avatar_frame', key: 'tablica' },
      { category: 'profile_theme', key: 'Tablica kredowa' },
      { category: 'guess_pin', key: 'kreda' },
    ],
  },
  {
    id: 'prymus',
    name: 'Zestaw Prymusa',
    description: 'Świadectwo z paskiem na awatarze i w tle, a na mapie szóstka z plusem.',
    icon: '📜',
    items: [
      { category: 'avatar_frame', key: 'swiadectwo' },
      { category: 'profile_theme', key: 'Świadectwo' },
      { category: 'guess_pin', key: 'szostka' },
    ],
  },
  {
    id: 'informatyk',
    name: 'Zestaw Informatyka',
    description: 'Klawiatura na awatarze, pracownia komputerowa w tle i terminalowy font.',
    icon: '⌨️',
    items: [
      { category: 'avatar_frame', key: 'klawiatura' },
      { category: 'profile_theme', key: 'Pracownia komputerowa' },
      { category: 'font', key: 'VT323' },
    ],
  },
]

export function getBundle(id: string): ShopBundle | null {
  return SHOP_BUNDLES.find((b) => b.id === id) ?? null
}

/** The ShopItem columns bundle resolution reads. */
export interface BundleShopItem {
  id: number
  name: string
  category: string
  price: number
  currency: string
  isActive: boolean
  frameEffect: string | null
  pinEffect: string | null
  nameEffect: string | null
  stickerId: string | null
}

/** True when a ShopItem is the one a reference points at. */
export function matchesRef(item: BundleShopItem, ref: BundleItemRef): boolean {
  if (item.category !== ref.category) return false
  switch (ref.category) {
    case 'avatar_frame': return item.frameEffect === ref.key
    case 'guess_pin': return item.pinEffect === ref.key
    case 'name_style': return item.nameEffect === ref.key
    case 'sticker': return item.stickerId === ref.key
    default: return item.name === ref.key
  }
}

/**
 * The bundle's items from a list of active shop items, in bundle order, or
 * null when any of them is missing or is not sold yet (a chat sticker before
 * CHAT_STICKERS_LIVE, lib/chatStickers.ts). Picks the lowest id on a tie, the
 * same row the seeds update. The caller leaves out what `isRetired` says is gone
 * (lib/seasonItems.ts): this file is also bundled for the browser and knows no
 * seasons.
 */
export function resolveBundle<T extends BundleShopItem>(bundle: ShopBundle, items: readonly T[]): T[] | null {
  const out: T[] = []
  for (const ref of bundle.items) {
    if (!isSellableCategory(ref.category)) return null
    const found = items
      .filter((i) => i.isActive && matchesRef(i, ref))
      .sort((a, b) => a.id - b.id)[0]
    if (!found) return null
    out.push(found)
  }
  return out
}

/** Prisma `where` that loads every candidate row for the given bundles. */
export function bundleItemsWhere(bundles: readonly ShopBundle[] = SHOP_BUNDLES) {
  const refs = bundles.flatMap((b) => b.items)
  const by = (category: BundleCategory) => refs.filter((r) => r.category === category).map((r) => r.key)
  const named = refs
    .filter((r) => !['avatar_frame', 'guess_pin', 'name_style', 'sticker'].includes(r.category))
    .map((r) => r.key)
  return {
    isActive: true,
    OR: [
      { category: 'avatar_frame', frameEffect: { in: by('avatar_frame') } },
      { category: 'guess_pin', pinEffect: { in: by('guess_pin') } },
      { category: 'name_style', nameEffect: { in: by('name_style') } },
      { category: 'sticker', stickerId: { in: by('sticker') } },
      { name: { in: named } },
    ],
  }
}

export interface BundlePrice {
  coins: number
  gems: number
}

export interface BundleQuote {
  /** Item ids the player still needs: what a purchase would grant. */
  missingIds: number[]
  /** What the missing items cost one by one, at base price. */
  fullPrice: BundlePrice
  /** What the bundle costs now. */
  price: BundlePrice
  /** 0, or BUNDLE_DISCOUNT_PERCENT when two or more items are missing. */
  discountPercent: number
}

/** Price the missing part of a bundle. */
export function quoteBundle(items: readonly BundleShopItem[], ownedIds: ReadonlySet<number>): BundleQuote {
  const missing = items.filter((i) => !ownedIds.has(i.id))
  const fullPrice: BundlePrice = { coins: 0, gems: 0 }
  for (const i of missing) {
    if (i.currency === 'gems') fullPrice.gems += i.price
    else fullPrice.coins += i.price
  }
  const discountPercent = missing.length >= 2 ? BUNDLE_DISCOUNT_PERCENT : 0
  const cut = (n: number) => (discountPercent > 0 ? Math.round(n * (1 - discountPercent / 100)) : n)
  return {
    missingIds: missing.map((i) => i.id),
    fullPrice,
    price: { coins: cut(fullPrice.coins), gems: cut(fullPrice.gems) },
    discountPercent,
  }
}
