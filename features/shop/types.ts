/** Shapes of GET /api/shop and GET /api/shop/wardrobe, as the shop UI reads them. */

/** stala: "Stała oferta", always here · dzis: on today's shelf · poza: back later. */
export type RotationState = 'stala' | 'dzis' | 'poza'

export interface ShopItem {
  id: number
  name: string
  description: string
  icon: string
  imageUrl: string | null
  category: string
  itemType: string
  rarity: string
  isPermanent: boolean
  isLimitedEdition: boolean
  limitedUntil: string | null
  price: number
  currency: string
  onSale: boolean
  salePercent: number
  originalPrice: number | null
  saleEndsAt: string | null
  stock: number
  isDailyFree: boolean
  requiresItemId: number | null
  particleColor: string | null
  particleImageUrl: string | null
  titleEffect: string | null
  frameEffect: string | null
  pinEffect: string | null
  nameEffect: string | null
  stickerId: string | null
  requiredLevel: number
  requiredGamesPlayed: number
  requiredTotalScore: number
  requiredDailyStreak: number
  requiredAccountAgeDays: number
  lastRotatedAt: string | null
  lastSaleAt: string | null
  isLocked: boolean
  /** Purchasable today. */
  inRotation: boolean
  rotation: RotationState
  /** On today's shelf and rotating: when it leaves (null = stays a while). */
  leavesAt: string | null
  /** Off the shelf: the UTC day it is next on it (an estimate). */
  nextReturnAt: string | null
  returnsInDays: number | null
  createdAt: string
  /** On the newest season's track: the "Nowość" badge. */
  isNew: boolean
  /** Its level on that track, or null. */
  passLevel: number | null
  owned: boolean
  quantity: number
  isEquipped: boolean
  dailyFreeClaimed: boolean
}

export interface Price {
  coins: number
  gems: number
}

export interface BundleItem {
  id: number
  name: string
  category: string
  icon: string
  rarity: string
  price: number
  currency: string
  owned: boolean
  frameEffect: string | null
  pinEffect: string | null
  nameEffect: string | null
  stickerId: string | null
  titleEffect: string | null
}

export interface ShopBundle {
  id: string
  name: string
  description: string
  icon: string
  itemIds: number[]
  items: BundleItem[]
  /** What the player pays now: only the items they do not own, discounted. */
  price: Price
  /** The same missing items at full price. */
  fullPrice: Price
  discountPercent: number
  maxDiscountPercent: number
  missingCount: number
  ownedAll: boolean
}

export interface ShopSeason {
  key: string
  number: number
  name: string
  label: string
  startsAt: string
  endsAt: string | null
  preview: boolean
  daysLeft: number | null
}

export interface UserStats { level: number; gamesPlayed: number; totalScore: number; dailyStreak: number; accountAgeDays: number }

export interface ShopData {
  items: ShopItem[]
  resetAt: string
  rotation?: { date: string; resetAt: string; slots: Record<string, number> }
  bundles?: ShopBundle[]
  season?: ShopSeason | null
  newSeason?: { key: string; label: string } | null
  userStats: UserStats
}

export interface Balance { coins: number; gems: number }

export type EquipSlot = 'avatar_frame' | 'profile_theme' | 'title' | 'font' | 'guess_pin' | 'name_style'

export interface WardrobeItem {
  id: number
  name: string
  description: string
  icon: string
  imageUrl: string | null
  category: string
  itemType: string
  rarity: string
  frameEffect: string | null
  titleEffect: string | null
  pinEffect: string | null
  nameEffect: string | null
  stickerId: string | null
  particleColor: string | null
  isActive: boolean
}

export interface WardrobeEntry {
  itemId: number
  quantity: number
  isEquipped: boolean
  purchasedAt: string
  item: WardrobeItem
}

export interface Wardrobe {
  user: {
    id: number
    username: string
    displayName: string
    avatarUrl: string | null
    level: number
    coins: number
    gems: number
  }
  equipped: Record<EquipSlot, number | null>
  inventory: WardrobeEntry[]
}

/** What the try-on needs of a cosmetic: any shop, bundle or wardrobe item fits. */
export interface LookPiece {
  id?: number
  category: string
  name: string
  icon: string
  frameEffect?: string | null
  titleEffect?: string | null
  pinEffect?: string | null
  nameEffect?: string | null
  stickerId?: string | null
}

/** The selected thing in the shop: one item or one bundle. */
export type ShopSelection = { kind: 'item'; id: number } | { kind: 'bundle'; id: string }
