/**
 * The wire shape of a profile's social and stats half (lib/profileSocial.ts
 * builds it; GET /api/users/[username] and GET /api/profile send it as
 * `social`). Types only, so client components can import them.
 */

import type { BadgeId } from '@/lib/badges'
import type { PlayerCard } from '@/lib/playerCosmetics'
import type { VisibleStatus } from '@/lib/socket/realtimeContract'

/** One earned badge on the shelf (lib/badgesServer.ts BadgeView). */
export interface ProfileBadge {
  id: BadgeId
  /** When it was granted; null for a derived badge. */
  grantedAt: string | null
  /** The admin's note on a granted badge, sent to the owner only. */
  reason: string | null
}

/** One versus mode's human record (VersusModeStat). */
export interface VersusModeLine {
  /** lib/versusModes.ts key. */
  mode: string
  /** Polish label ("Klasyk", "Blitz"). */
  label: string
  matches: number
  wins: number
  bestScore: number
}

/** A pinned cosmetic, with what ItemArt needs to draw it. */
export interface ShowcaseItem {
  id: number
  name: string
  icon: string
  imageUrl: string | null
  category: string
  rarity: string
  frameEffect: string | null
  titleEffect: string | null
  pinEffect: string | null
  nameEffect: string | null
  stickerId: string | null
}

/** One showcase slot as the profile draws it (only entries the player still has). */
export type ShowcaseView =
  | { kind: 'badge'; id: BadgeId }
  | { kind: 'item'; id: number; item: ShowcaseItem }

/** How the viewer stands with the profile's owner. "They blocked you" reads as 'none'. */
export type ProfileRelation = 'self' | 'none' | 'pending_sent' | 'pending_received' | 'friends' | 'blocked'

export interface ProfileSocial {
  badges: ProfileBadge[]
  /** Own profile only: what the "do zdobycia" cards measure against. */
  badgeProgress: { streakBest: number; level: number; versusWins: number } | null
  streak: {
    /** The live daily streak (0 once a day was missed). */
    current: number
    /** The longest one ever (never below `current`). */
    best: number
    /** The last 7 UTC days, oldest first: true where the player was active. */
    week: boolean[]
    /** Whether today already counts. */
    today: boolean
  }
  versus: {
    /** Human wins, lifetime (User.versusWins). */
    wins: number
    /** Human matches: the per-mode record, never below the wins. */
    matches: number
    /** Percent, once at least 5 matches are on record; else null. */
    winRate: number | null
    bestStreak: number
    bestMode: VersusModeLine | null
    modes: VersusModeLine[]
    /** Bot ladder rating (BotEloCard). */
    rating: number
    peakRating: number
    botMatches: number
    botWins: number
  }
  puzzles: {
    solved: number
    /** Fastest solve, ms; null with none. */
    bestMs: number | null
  }
  /** The live season's pass tier; null when no season could be read. */
  pass: { seasonLabel: string; tier: number; max: number; pct: number; maxed: boolean } | null
  /** "2B": the class team, else the GorkaAPI school class. */
  schoolClass: string | null
  gorkaApi: { verified: boolean; schoolClass: string | null }
  /** Friends in common with the viewer (signed-in visitors only). */
  mutual: { count: number; players: PlayerCard[] } | null
  relation: ProfileRelation
  /** As the realtime server shows them to the viewer (hidden and blocked read offline). */
  presence: { status: VisibleStatus; room: string | null }
  showcase: ShowcaseView[]
}
