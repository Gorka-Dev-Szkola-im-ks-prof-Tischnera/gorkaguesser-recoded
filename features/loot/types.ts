import type { ItemArtItem } from '@/components/ItemArt'

/** A thing on one of the loot screens. Every item payload of the app fits: the shop's, the wardrobe's, the backpack's. `id` is ShopItem.id. */
export interface LootItem extends ItemArtItem {
  id: number
  rarity?: string
  itemType?: string
  /** a chest: which one. Known by its name when the payload has none */
  chestTierKey?: string | null
  /** a boost: what it makes more of, how many times, for how long. Known by its name when the payload has none */
  boostKind?: string | null
  boostMultiplier?: number | null
  boostDurationMs?: number | null
}

/** Who gave a present. */
export interface Giver {
  name: string
  username?: string
  avatarUrl?: string | null
}

export interface DrinkRequest {
  /** the boost, as it lies in the backpack */
  item: LootItem
  /** how many of them the player has, this one included. Looked up when left out */
  quantity?: number
  /** after the boost has started and the screen is gone: reload what you show. Never called when nothing was drunk */
  onDone?: () => void
}

export interface WearRequest {
  /** a frame, a title, a theme, a nick style, a font or a pin the player owns */
  item: LootItem
  /** after it is on and the screen is gone: reload what you show. Never called when nothing was put on */
  onDone?: () => void
}

export interface GiftRequest {
  from: Giver
  /** what is inside, or only its name: then it is looked up in the player's backpack */
  item: LootItem | string
  /** after the parcel is unwrapped and the screen is gone */
  onDone?: () => void
}
