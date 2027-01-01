import type { AppStateSeed } from '@/features/app-state/AppStateProvider'
import type { PlayerCosmetics } from '@/lib/playerCosmetics'

/** The signed-in player as the frame of a screen knows them. Numbers that change while they play (coins, level) are in useAppState(). */
export interface ShellPlayer {
  id: number
  username: string
  displayName: string
  avatarUrl: string | null
  /** their own address, for the "confirm your e-mail" question. Never of anybody else. null when the account has none */
  email: string | null
  cosmetics: PlayerCosmetics
  isAdmin: boolean
  isModerator: boolean
  /** unread notifications when the page was made; the live number is useNews() */
  unread: number
  /** days left to confirm the address, or null when it is confirmed or there is none */
  verifyDaysLeft: number | null
  /** a GorkaAPI account is linked */
  schoolAccount: boolean
  clan: { slug: string; name: string } | null
  /** today's free chest has not been opened */
  dailyReady: boolean
  createdAt: string
}

export interface ShellSeason {
  key: string
  /** "Plan lekcji" */
  name: string
  /** `Sezon „Plan lekcji”` */
  label: string
  endsAt: string | null
}

export interface ShellData {
  seed: AppStateSeed
  player: ShellPlayer | null
  season: ShellSeason | null
}
