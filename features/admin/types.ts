/** Shared data shapes for the admin screen's tabs — split out of
 *  app/(app)/admin/page.tsx so every extracted tab/modal can import the one
 *  definition instead of redeclaring (and risking drift on) its own copy. */

export interface Panorama { id: number; name: string; floor: number; x: number; y: number; panoramaPath: string; isActive: boolean; createdAt: string; validFloors?: string }

export interface DayPoint { date: string; count: number }

export interface Stats {
  totalUsers: number
  totalGames: number
  totalPanoramas: number
  totalPlaytimeMs: number
  avgPlaytimeMsPerPlayer: number
  totalCoinsInCirculation: number
  totalGemsInCirculation: number
  totalCoinsEarnedAllTime: number
  totalInventoryItems: number
  totalAdRewards: number
  totalQuestCompletions: number
  totalQuestClaims: number
  totalVersusGames: number
  totalVersusWins: number
  activeToday: number
  activeLast7Days: number
  activeLast30Days: number
  bannedUsers: number
  totalRoundsPlayed: number
  avgScorePerRound: number
  avgDistancePerRound: number
  registrationsPerDay: DayPoint[]
  gamesPerDay: DayPoint[]
  dauPerDay: DayPoint[]
  coinsPerDay: { date: string; coins: number; xp: number }[]
  hardestPanoramas: {
    panoramaId: number
    name: string
    floor: number
    building: string
    avgScore: number
    avgDistance: number | null
    wrongFloorRate: number
    guesses: number
  }[]
}
export interface AdminUser { id: number; username: string; displayName: string; email: string; isAdmin: boolean; isModerator: boolean; isBanned: boolean; banReason: string | null; createdAt: string; gamesPlayed: number; coins: number; gems: number }
export interface AdminCosmetic { id: number; name: string; description: string; icon: string; imageUrl: string | null; category: string; itemType: string; rarity: string; isPermanent: boolean; price: number; currency: string; onSale: boolean; salePercent: number; saleEndsAt: string | null; isActive: boolean; isDailyFree: boolean; requiresItemId: number | null; particleColor: string | null; particleImageUrl: string | null; titleEffect: string | null }
export interface AdminCode { id: number; code: string; type: string; coins: number; gems: number; isActive: boolean; createdAt: string; expiresAt: string | null; _count: { redemptions: number }; redemptions: { userId: number; user: { username: string }; redeemedAt: string }[] }
