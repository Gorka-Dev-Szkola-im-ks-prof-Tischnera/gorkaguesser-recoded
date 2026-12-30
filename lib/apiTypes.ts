/**
 * What the endpoints of the 2027 redesign answer with, shared by the route handlers and the screens. No runtime imports, so both the
 * server and the client can import it. Dates are ISO strings.
 */

/* ---------------------------------------------------------------- pop-ups of the day (lib/popups.ts) */

/** `white icon` classes on the play screen: ic-star, ic-coin, ic-fist, ic-peace, ic-puzzle, ic-gift */
export const POPUP_ICONS = ['star', 'coin', 'fist', 'peace', 'puzzle', 'gift'] as const
export type PopupIcon = (typeof POPUP_ICONS)[number]

export const POPUP_AUDIENCES = ['all', 'no_class', 'few_friends', 'no_school', 'new_players'] as const
export type PopupAudience = (typeof POPUP_AUDIENCES)[number]

/** How many of them one player sees a day. */
export const POPUPS_A_DAY = 3
export const POPUP_TITLE_MAX = 60
export const POPUP_BODY_MAX = 240

export interface TodayPopup {
  id: number
  icon: PopupIcon
  title: string
  body: string
  /** a path inside the app */
  target: string
}

/** GET /api/popups. Empty for a guest, after today's have been closed, and while muted with nothing newer. */
export interface PopupsAnswer {
  popups: TodayPopup[]
}

/** POST /api/popups when the player closes them (or leaves through one): done for today. */
export interface PopupsClosed {
  /** ids of the cards that were on top at least once */
  seen: number[]
  /** the one whose button was pressed */
  opened?: number
  /** "Nie pokazuj, dopóki nie wyjdą nowe" */
  mute?: boolean
}

/** GET /api/admin/popups gives `{ popups: AdminPopup[] }` in the order they are shown. */
export interface AdminPopup extends TodayPopup {
  audience: PopupAudience
  position: number
  active: boolean
  publishedAt: string
  views: number
  opens: number
}
/** POST /api/admin/popups and PATCH /api/admin/popups/[id] (any part of it). PUT /api/admin/popups `{ ids }` sets the order, DELETE /api/admin/popups/[id] removes one. */
export interface PopupInput {
  icon: PopupIcon
  title: string
  body: string
  audience: PopupAudience
  target: string
  active: boolean
}

/* ---------------------------------------------------------------- the GorkaCoin (lib/gorkaCoin.ts) */

export const COIN_PRICE = { coins: 10_000, gems: 1_000 } as const

export const COIN_PICKUPS = ['long_break', 'before', 'after', 'any'] as const
export type CoinPickup = (typeof COIN_PICKUPS)[number]
export const COIN_SOURCES = ['shop', 'ranking', 'contest', 'help', 'other'] as const
export type CoinSource = (typeof COIN_SOURCES)[number]
export type CoinStatus = 'new' | 'done' | 'cancelled'

export interface MyCoinOrder {
  id: number
  source: CoinSource
  status: CoinStatus
  /** the number on the back, once it has been handed over */
  serial: number | null
  discord: string
  instagram: string
  pickup: CoinPickup
  createdAt: string
  closedAt: string | null
}

/** GET /api/coin. Open to guests: they get `mine: null` and `order: null`. */
export interface CoinOffer {
  /** sell: can be ordered; wait: ordered, not handed over; have: in their hands; out: the shop's part is gone */
  state: 'sell' | 'wait' | 'have' | 'out'
  /** the whole edition, 100 */
  total: number
  /** what is left of the shop's part */
  left: number
  /** what counts towards it: the balance without coins and gems that came from ads (lib/spend.ts). What the account holds is in useAppState() */
  mine: { coins: number; gems: number } | null
  /** the order that `wait` or `have` is about */
  order: MyCoinOrder | null
  /** to start the form with: the handles from the profile */
  contact: { discord: string; instagram: string } | null
}

/** POST /api/coin/order, answered with CoinBalance. 409 with `error` when somebody else took the last one or this player already has theirs. */
export interface CoinOrderInput {
  discord?: string
  instagram?: string
  pickup: CoinPickup
}
/** The answer of POST /api/coin/order and POST /api/coin/cancel `{ id }`: balances to give to useAppState().applyBalances() and the new state. */
export interface CoinBalance {
  coins: number
  gems: number
  offer: CoinOffer
}

export interface CoinSettingsJson {
  total: number
  shopLeft: number
  rankLeft: number
  otherLeft: number
  /** the first place of a month gets one by itself */
  autoRanking: boolean
  onePerPerson: boolean
}
export interface AdminCoinOrder extends MyCoinOrder {
  user: { id: number; username: string; displayName: string; avatarUrl: string | null; className: string | null }
  note: string
  paid: { coins: number; gems: number }
}
/** GET /api/admin/coins */
export interface AdminCoins {
  settings: CoinSettingsJson
  /** ordered or won and not handed over yet; how many are out */
  waiting: number
  handedOver: number
  /** newest first; the ones that wait are on top */
  orders: AdminCoinOrder[]
}
/** PATCH /api/admin/coins: any part of the settings but `total`. The three parts together can never be more than the coins that are left. */
export type CoinSettingsInput = Partial<Omit<CoinSettingsJson, 'total'>>
/** POST /api/admin/coins: a free one. 'ranking' takes it from the ranking's part, the rest from `otherLeft`. */
export interface CoinGiftInput {
  username: string
  source: Exclude<CoinSource, 'shop'>
  note?: string
}
/** PATCH /api/admin/coins/[id]. `hand` needs the serial (1 to total, not used yet), `cancel` pays back what was paid and returns the coin to its part. All admin coin calls answer with AdminCoins. */
export type CoinOrderAction = { action: 'hand'; serial: number } | { action: 'cancel' } | { action: 'reopen' }

/* ---------------------------------------------------------------- the ranking, a month of it, and past seasons */

export const MONTH_SORTS = ['points', 'games', 'average', 'wins'] as const
export type MonthSort = (typeof MONTH_SORTS)[number]

/** GET /api/leaderboard?board=month&sort=&page= answers with the usual row (LeaderboardEntry) where totalScore is the month's points and gamesPlayed and wins are the month's. */
export interface MonthInfo {
  /** "2026-12" */
  key: string
  /** "Grudzień" */
  name: string
  year: number
  /** the first moment of the next month, UTC */
  endsAt: string
  daysLeft: number
  /** true while the first place really gets a GorkaCoin: automatic prizes are on and the ranking's part still has one */
  prize: boolean
  /** who won the month before, if anybody did */
  last: { month: string; name: string; username: string; displayName: string; avatarUrl: string | null; points: number } | null
}

/** One season on /sezony and in the season sheet of the profile (lib/seasonHistory.ts). Newest first. */
export interface SeasonCard {
  id: number
  key: string
  number: number
  /** "Plan lekcji" */
  name: string
  /** "Sezon „Plan lekcji”" */
  label: string
  startsAt: string
  endsAt: string | null
  /** running now. A finished one is `live: false` */
  live: boolean
  daysLeft: number | null
  /** how many people are on its board */
  players: number
  trackLength: number
  /** null for a guest and for somebody who did not play in it */
  mine: { level: number; passLevel: number; rank: number | null; points: number; games: number; items: number } | null
  /** its own cosmetics, the rarest first, at most 12 */
  items: SeasonCardItem[]
}
export interface SeasonCardItem {
  id: number
  name: string
  category: string
  rarity: string
  icon: string
  imageUrl: string | null
  frameEffect: string | null
  titleEffect: string | null
  pinEffect: string | null
  nameEffect: string | null
  stickerId: string | null
  owned: boolean
  /** no longer sold anywhere */
  gone: boolean
}

/**
 * The season a thing comes from, on shop items, wardrobe rows, a profile's items and the ranking. `null` for what was never on a track.
 * `gone` means its season is over and the shop will not sell it again: "Zdobyto · Lato 2026" for an owner, "Niedostępne" for the rest.
 */
export interface SeasonTag {
  key: string
  /** "Lato 2026" */
  name: string
  gone: boolean
}

/* ---------------------------------------------------------------- the end of a game */

export interface UnlockedReward {
  /** LevelReward.id, to claim with POST /api/level-rewards */
  id: number
  level: number
  name: string
  rewardType: string
  rewardValue: number
  /** what the thing looks like, for ItemArt */
  item: { name: string; category: string; rarity: string; icon: string; imageUrl: string | null; frameEffect: string | null; titleEffect: string | null; pinEffect: string | null; nameEffect: string | null; stickerId: string | null } | null
}
/** `pass` in the answer of POST /api/game/finish and in the versus match result: what the game did to the pass. */
export interface PassStep {
  from: number
  to: number
  /** rows between `from` and `to` that can be claimed now */
  unlocked: UnlockedReward[]
}

/* ---------------------------------------------------------------- the profile */

export const BIO_STYLES = ['say', 'note', 'tape', 'neon'] as const
export type BioStyle = (typeof BIO_STYLES)[number]
export const BIO_MAX = 300
/** Each value is an id from the fixed lists in lib/bio.ts; a missing key is not shown. */
export interface BioFacts {
  floor?: string
  mode?: string
  when?: string
}

/* ---------------------------------------------------------------- the first visit after the update (lib/welcome.ts) */

/** GET /api/welcome. `null` when there is nothing to show; POST /api/welcome remembers that it was seen, per account. */
export interface WelcomeAnswer {
  welcome: Welcome | null
}
export interface Welcome {
  key: string
  /** null for somebody who did not play this year: that card is skipped */
  year: YearReview | null
}
export interface YearReview {
  year: number
  /** place among everybody who played this year, by points */
  rank: number
  games: number
  wins: number
  points: number
  /** "P2": the floor they guess best on */
  floor: string | null
}
