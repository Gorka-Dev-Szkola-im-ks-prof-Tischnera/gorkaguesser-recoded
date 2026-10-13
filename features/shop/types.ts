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
  requiredLevel: number
  requiredGamesPlayed: number
  requiredTotalScore: number
  requiredDailyStreak: number
  requiredAccountAgeDays: number
  lastRotatedAt: string | null
  lastSaleAt: string | null
  isLocked: boolean
  inRotation: boolean
  owned: boolean
  quantity: number
  isEquipped: boolean
  dailyFreeClaimed: boolean
}

export interface UserStats { level: number; gamesPlayed: number; totalScore: number; dailyStreak: number; accountAgeDays: number }
export interface ShopData { items: ShopItem[]; resetAt: string; userStats: UserStats }
export interface Balance { coins: number; gems: number }
