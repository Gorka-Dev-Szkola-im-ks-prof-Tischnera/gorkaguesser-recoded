/**
 * What the profile answers look like: GET /api/profile (your own, OwnProfileAnswer) and GET /api/users/[username] (somebody else's,
 * PublicProfileAnswer). Both share ProfileBase, and `social` in it, which lib/profileSocial.ts builds. The routes are checked against
 * these types, so a screen can rely on them. Types only, so client components can import them.
 */

import type { BioFacts, BioStyle, SeasonTag } from '@/lib/apiTypes'
import type { BadgeId } from '@/lib/badges'
import type { GorkaApiLinkView } from '@/lib/gorkaapi/types'
import type { PlayerCard, PlayerCosmetics } from '@/lib/playerCosmetics'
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
  /** The season it comes from. The server always sends it. */
  season?: SeasonTag | null
}

/** A thing on a profile: what ItemArt needs to draw it, and the season it belongs to (null for an ordinary one, see lib/seasonItems.ts). */
export interface ProfileItem extends ShowcaseItem {
  season: SeasonTag | null
}

/** One showcase slot as the profile draws it (only entries the player still has). */
export type ShowcaseView =
  | { kind: 'badge'; id: BadgeId }
  | { kind: 'item'; id: number; item: ShowcaseItem }

/** How the viewer stands with the profile's owner. "They blocked you" reads as 'none'. */
export type ProfileRelation = 'self' | 'none' | 'pending_sent' | 'pending_received' | 'friends' | 'blocked'

/** What people play, in the order of the statistics. The same ids as BIO_MODES (lib/bio.ts). */
export type PlayedMode = 'solo' | 'versus' | 'puzzle' | 'blitz'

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
  /** The running season's numbers. Zeros before the first game in it, null when no season could be read. */
  season: {
    key: string
    name: string
    /** "Sezon „Plan lekcji”" */
    label: string
    points: number
    /** Solo games and matches against people. */
    games: number
    /** Matches against people, and how many of them were won. */
    matches: number
    wins: number
    /** Percent of `matches`; null before the first. */
    winRate: number | null
    /** The place on the live board by points; null for somebody who is not on it. */
    rank: number | null
  } | null
  /** Finished games, all of them unless it says otherwise. */
  games: {
    /** The last 7 UTC days, oldest first, today last. */
    days: { day: string; count: number }[]
    /** Matches against bots are in `versus` and `blitz` too. The favourite mode is the one with the most. */
    modes: { mode: PlayedMode; label: string; count: number }[]
    /** Most points in one solo game of at most 5 rounds, 2500 being all of them. Null before the first. */
    best: number | null
  }
  versus: {
    /** Human wins, lifetime (User.versusWins). */
    wins: number
    /** Human matches, lifetime. More than `modes` add up to: those are counted since December 2026. */
    matches: number
    /** Percent of `matches`; null before the first. */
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
  /** The live season's pass: level 1 to `max`, points inside the level and what the level costs (0 at the top). Null when no season could be read. */
  pass: { seasonLabel: string; level: number; xpInLevel: number; xpForNext: number; tier: number; max: number; pct: number; maxed: boolean } | null
  /** The class they play for ("2B"), as on /klasy. */
  schoolClass: string | null
  /** `schoolClass` is the class on the school account: the owner's own profile only, for everybody else null. */
  gorkaApi: { verified: boolean; schoolClass: string | null }
  /** How many friends: the owner's own profile only. Visitors get `mutual`. */
  friends: number | null
  /** Friends in common with the viewer (signed-in visitors only). */
  mutual: { count: number; players: PlayerCard[] } | null
  relation: ProfileRelation
  /** As the realtime server shows them to the viewer: hidden and blocked read offline, and so does everybody to a guest. */
  presence: { status: VisibleStatus; room: string | null }
  /** "Ostatnio: 2 godz. temu", for a signed-in visitor while they are offline. Null when they hide their status or either one blocked the other. */
  lastSeenAt: string | null
  showcase: ShowcaseView[]
}

/** Six pockets: what the player wears. */
export interface WornItems {
  equippedFrame: ProfileItem | null
  equippedTheme: ProfileItem | null
  equippedTitle: ProfileItem | null
  equippedFont: ProfileItem | null
  equippedNameStyle: ProfileItem | null
  equippedPin: ProfileItem | null
}

/** What your own and somebody else's profile have in common. */
export interface ProfileBase extends WornItems {
  id: number
  username: string
  displayName: string
  avatarUrl: string | null
  /** The player's own picture. It takes the place of the theme's 3D cover. */
  bannerUrl: string | null
  /** Show all of it on a blurred copy ("Cały obrazek") instead of filling the box ("Wypełnij"). */
  bannerBlurBg: boolean
  /** Which part of a filled picture is in view, 0 to 100 from the top. */
  bannerY: number
  bannerUnlocked: boolean
  bio: string
  bioStyle: BioStyle
  bioFacts: BioFacts
  instagram: string
  discord: string
  level: number
  xpProgress: { current: number; needed: number; pct: number }
  /** All-time, like the next two. The season's numbers are in `social.season`. */
  totalScore: number
  gamesPlayed: number
  /** Counts every solo game with a point in it. For matches won use `social.versus` or `social.season`. */
  wins: number
  botElo: number
  botPeakElo: number
  botMatchesPlayed: number
  botMatchesWon: number
  createdAt: string
  isAdmin: boolean
  isModerator: boolean
  /** A school account (GorkaAPI) is linked. Nothing else about it is public. */
  schoolAccount: boolean
  /** Everything they wear, in the shape every chip reads. */
  cosmetics: PlayerCosmetics
  social: ProfileSocial
}

/** A row of the backpack, newest first. */
export interface OwnItem {
  /** The row itself, as in GET /api/chests: what opening a chest from the backpack asks for. */
  inventoryId: number
  itemId: number
  quantity: number
  isEquipped: boolean
  purchasedAt: string
  item: ProfileItem & {
    itemType: string
    /** A juice: what it multiplies ('xp' or 'coins'), by how much and for how long. Null for everything else. */
    boostKind: string | null
    boostMultiplier: number | null
    boostDurationMs: number | null
    /** A chest: its ChestTier.key. */
    chestTierKey: string | null
  }
}

/** GET /api/profile */
export interface OwnProfileAnswer extends ProfileBase {
  /** null for an account without one (a school account made through Librus) */
  email: string | null
  coins: number
  gems: number
  experience: number
  versusWins: number
  lastActiveAt: string | null
  /** False for an account made with the school login that never set one: "Ustaw hasło", and no unlinking. */
  hasPassword: boolean
  /** `enabled` is false on a server without a school login. */
  gorkaApi: { enabled: boolean; link: GorkaApiLinkView | null }
  xpBoostActiveUntil: string | null
  xpBoostMultiplier: number
  coinsBoostActiveUntil: string | null
  coinsBoostMultiplier: number
  equippedFrameId: number | null
  equippedThemeId: number | null
  equippedTitleId: number | null
  equippedFontId: number | null
  equippedNameStyleId: number | null
  equippedPinId: number | null
  inventory: OwnItem[]
}

/** A wish of somebody else. */
export interface ProfileWish extends ProfileItem {
  price: number
  currency: string
  itemType: string
  /** The viewer has one too. A note, never a reason not to give it. */
  ownedByViewer: boolean
  /** Would a gift go through, by the rules of POST /api/gifts. */
  giftable: boolean
  blockReason: string | null
  blockBadge: string | null
}

/** GET /api/users/[username] */
export interface PublicProfileAnswer extends ProfileBase {
  /** `social.relation` without blocks, for the gift dialog. */
  friendStatus: 'none' | 'pending_sent' | 'pending_received' | 'friends'
  /** Their collection: frames, themes, titles, pins and other cosmetics, newest first. */
  ownedCosmetics: (ProfileItem & { isEquipped: boolean })[]
  wishlist: ProfileWish[]
}

/** PATCH /api/profile (PUT is the same): any part of it. */
export interface ProfileChange {
  displayName?: string
  bio?: string
  bioStyle?: BioStyle
  /** Replaced as a whole: {} takes all of them off. */
  bioFacts?: BioFacts
  instagram?: string
  discord?: string
  /** null: back to the theme's 3D cover. Or a picture this player uploaded before, which is how "Cofnij" puts it back. */
  bannerUrl?: string | null
  bannerY?: number
  bannerBlurBg?: boolean
}
/** The answer: all of these as they are now. */
export type SavedProfile = Required<ProfileChange> & { id: number }
