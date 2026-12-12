import type { GorkaApiLinkView } from '@/lib/gorkaapi/types'
import type { PlayerCosmetics } from '@/lib/playerCosmetics'
import type { ProfileSocial } from '@/lib/profileSocialTypes'

export interface EquippedItem { id: number; name: string; icon: string; imageUrl: string | null; category: string; particleColor?: string | null; particleImageUrl?: string | null; titleEffect?: string | null; frameEffect?: string | null }
export interface InventoryItem { itemId: number; quantity: number; isEquipped: boolean; item: { id: number; name: string; icon: string; imageUrl: string | null; category: string; itemType: string; rarity?: string; frameEffect?: string | null; titleEffect?: string | null; pinEffect?: string | null; nameEffect?: string | null; stickerId?: string | null } }

export interface Profile {
  id: number
  username: string
  displayName: string
  email: string
  /**
   * False for an account created through GorkaAPI that has never set one. The
   * profile page uses it to offer "Ustaw hasło" instead of "Zmień hasło", and
   * to refuse an unlink that would leave the player with no way back in.
   */
  hasPassword: boolean
  /** `enabled` is false on a deploy with no GorkaAPI configured at all. */
  gorkaApi: { enabled: boolean; link: GorkaApiLinkView | null }
  bio: string
  instagram: string
  discord: string
  avatarUrl: string | null
  bannerUrl: string | null
  coins: number
  gems: number
  totalScore: number
  level: number
  experience: number
  xpBoostActiveUntil: string | null
  xpBoostMultiplier: number
  coinsBoostActiveUntil: string | null
  coinsBoostMultiplier: number
  gamesPlayed: number
  wins: number
  versusWins: number
  /** Bot-ladder rating. Separate from versusWins on purpose. */
  botElo: number
  botPeakElo: number
  botMatchesPlayed: number
  botMatchesWon: number
  isAdmin: boolean
  isModerator: boolean
  xpProgress: { current: number; needed: number; pct: number }
  bannerUnlocked: boolean
  bannerBlurBg: boolean
  equippedFrame: EquippedItem | null
  equippedTheme: EquippedItem | null
  equippedTitle: EquippedItem | null
  equippedFont: EquippedItem | null
  /** Everything the player wears, as lib/cosmetics.ts loads it for every chip. */
  cosmetics?: PlayerCosmetics
  inventory: InventoryItem[]
  /** Badges, streak, versus, puzzles, pass, class, showcase (lib/profileSocial.ts). */
  social?: ProfileSocial | null
}
