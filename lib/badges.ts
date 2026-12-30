/*
 * Badges ("odznaki"): the registry, the rules that derive them from a
 * player's data, and the profile showcase format.
 *
 * Plain data and pure functions, no Prisma and no React, so client
 * components, API routes and the socket server can all import it. The
 * loaders (one SQL statement for a whole list) and the grant/revoke writes
 * live in lib/badgesServer.ts; the art is components/badges/BadgeArt.tsx,
 * one drawing per badge whose subject matches its name.
 *
 * Two kinds:
 *   derived  computed from data on every read, never stored: the longest
 *            daily streak (User.streakBest), the GorkaAPI link, the account
 *            level, human versus wins, the moderator role.
 *   granted  a UserBadge row an admin wrote (or the "Potwierdź błąd" button
 *            on a contact thread): contributor, moderator, bug catcher.
 * "Moderator" is both: the role gives it, and an admin can also grant it to
 * someone who helps without the role.
 */

export const BADGE_IDS = [
  'streak_7',
  'streak_30',
  'streak_100',
  'gorkaapi_verified',
  'level_10',
  'level_25',
  'level_50',
  'level_100',
  'versus_10',
  'versus_50',
  'versus_100',
  'contributor',
  'moderator',
  'bug_catcher',
] as const

export type BadgeId = (typeof BADGE_IDS)[number]

/** Bronze, silver and gold steps of a ladder; "special" is a one-off. */
export type BadgeTier = 'bronze' | 'silver' | 'gold' | 'special'

/** Badges of one family stack: a compact row shows only the highest. */
export type BadgeFamily = 'streak' | 'gorkaapi' | 'level' | 'versus' | 'contributor' | 'moderator' | 'bug_catcher'

export interface BadgeDef {
  id: BadgeId
  /** Polish name, shown as the label and tooltip. */
  name: string
  /** How it is earned, in Polish, one sentence. */
  how: string
  tier: BadgeTier
  family: BadgeFamily
  /** derived: computed from data. granted: a UserBadge row. both: either. */
  source: 'derived' | 'granted' | 'both'
  /** Higher first in every row: rare and staff badges lead. */
  rank: number
}

export const BADGE_TIER_LABELS: Record<BadgeTier, string> = {
  bronze: 'Brąz',
  silver: 'Srebro',
  gold: 'Złoto',
  special: 'Specjalna',
}

/** Streak tiers in days, read off User.streakBest (the longest daily streak). */
export const STREAK_BADGE_DAYS = { streak_7: 7, streak_30: 30, streak_100: 100 } as const
/** Account level milestones, read off User.level. When a season starts, the ones that were reached get a row (lib/seasonRoll.ts). */
export const LEVEL_BADGE_LEVELS = { level_10: 10, level_25: 25, level_50: 50, level_100: 100 } as const
/** Human versus wins (User.versusWins; bot matches never count). */
export const VERSUS_BADGE_WINS = { versus_10: 10, versus_50: 50, versus_100: 100 } as const

export const BADGES: Record<BadgeId, BadgeDef> = {
  streak_7: {
    id: 'streak_7', name: 'Iskra', tier: 'bronze', family: 'streak', source: 'derived', rank: 20,
    how: 'Graj 7 dni z rzędu (najdłuższa seria dzienna).',
  },
  streak_30: {
    id: 'streak_30', name: 'Pochodnia', tier: 'silver', family: 'streak', source: 'derived', rank: 40,
    how: 'Graj 30 dni z rzędu (najdłuższa seria dzienna).',
  },
  streak_100: {
    id: 'streak_100', name: 'Ognisko', tier: 'gold', family: 'streak', source: 'derived', rank: 70,
    how: 'Graj 100 dni z rzędu (najdłuższa seria dzienna).',
  },
  gorkaapi_verified: {
    id: 'gorkaapi_verified', name: 'Zweryfikowany przez GorkaAPI', tier: 'special', family: 'gorkaapi', source: 'derived', rank: 60,
    how: 'Połącz konto ze szkolnym kontem GorkaAPI.',
  },
  level_10: {
    id: 'level_10', name: 'Pierwsza górka', tier: 'bronze', family: 'level', source: 'derived', rank: 10,
    how: 'Zdobądź 10. poziom konta.',
  },
  level_25: {
    id: 'level_25', name: 'Kompas', tier: 'silver', family: 'level', source: 'derived', rank: 30,
    how: 'Zdobądź 25. poziom konta.',
  },
  level_50: {
    id: 'level_50', name: 'Szczyt', tier: 'gold', family: 'level', source: 'derived', rank: 55,
    how: 'Zdobądź 50. poziom konta.',
  },
  level_100: {
    id: 'level_100', name: 'Korona Górki', tier: 'special', family: 'level', source: 'derived', rank: 80,
    how: 'Zdobądź 100. poziom konta.',
  },
  versus_10: {
    id: 'versus_10', name: 'Pojedynkowicz', tier: 'bronze', family: 'versus', source: 'derived', rank: 15,
    how: 'Wygraj 10 meczów versus z ludźmi.',
  },
  versus_50: {
    id: 'versus_50', name: 'Rękawica', tier: 'silver', family: 'versus', source: 'derived', rank: 35,
    how: 'Wygraj 50 meczów versus z ludźmi.',
  },
  versus_100: {
    id: 'versus_100', name: 'Puchar Górki', tier: 'gold', family: 'versus', source: 'derived', rank: 65,
    how: 'Wygraj 100 meczów versus z ludźmi.',
  },
  contributor: {
    id: 'contributor', name: 'Oficjalny współtwórca', tier: 'special', family: 'contributor', source: 'granted', rank: 95,
    how: 'Przyznawana przez administrację za współtworzenie gry.',
  },
  moderator: {
    id: 'moderator', name: 'Moderator', tier: 'special', family: 'moderator', source: 'both', rank: 90,
    how: 'Dla moderatorów i osób, które pomagają pilnować porządku.',
  },
  bug_catcher: {
    id: 'bug_catcher', name: 'Łowca bugów', tier: 'special', family: 'bug_catcher', source: 'granted', rank: 85,
    how: 'Zgłoś błąd przez Kontakt, który administracja potwierdzi.',
  },
}

/** Badges an admin may grant and revoke by hand. */
export const GRANTABLE_BADGE_IDS = ['contributor', 'moderator', 'bug_catcher'] as const satisfies readonly BadgeId[]
export type GrantableBadgeId = (typeof GRANTABLE_BADGE_IDS)[number]

export function isBadgeId(id: unknown): id is BadgeId {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(BADGES, id)
}

export function isGrantableBadgeId(id: unknown): id is GrantableBadgeId {
  return typeof id === 'string' && (GRANTABLE_BADGE_IDS as readonly string[]).includes(id)
}

export function getBadge(id: string | null | undefined): BadgeDef | null {
  return isBadgeId(id) ? BADGES[id] : null
}

/** What deriveBadges reads. Every field is a plain column or a join flag. */
export interface BadgeFacts {
  streakBest: number
  level: number
  versusWins: number
  gorkaApiVerified: boolean
  isModerator: boolean
}

/** The badges a player's data earns, unordered. */
export function deriveBadges(f: BadgeFacts): BadgeId[] {
  const out: BadgeId[] = []
  for (const [id, days] of Object.entries(STREAK_BADGE_DAYS) as [BadgeId, number][]) {
    if (f.streakBest >= days) out.push(id)
  }
  for (const [id, lvl] of Object.entries(LEVEL_BADGE_LEVELS) as [BadgeId, number][]) {
    if (f.level >= lvl) out.push(id)
  }
  for (const [id, wins] of Object.entries(VERSUS_BADGE_WINS) as [BadgeId, number][]) {
    if (f.versusWins >= wins) out.push(id)
  }
  if (f.gorkaApiVerified) out.push('gorkaapi_verified')
  if (f.isModerator) out.push('moderator')
  return out
}

/** Unique, known ids, most prestigious first. */
export function orderBadges(ids: Iterable<string>): BadgeId[] {
  const seen = new Set<BadgeId>()
  for (const id of ids) if (isBadgeId(id)) seen.add(id)
  return [...seen].sort((a, b) => BADGES[b].rank - BADGES[a].rank)
}

/**
 * The few badges a compact row shows: one per family (the highest step of a
 * ladder; three streak badges in a row would read as one badge thrice), most
 * prestigious first, at most `max`.
 */
export function topBadges(ids: Iterable<string>, max = 3): BadgeId[] {
  const out: BadgeId[] = []
  const families = new Set<BadgeFamily>()
  for (const id of orderBadges(ids)) {
    const fam = BADGES[id].family
    if (families.has(fam)) continue
    families.add(fam)
    out.push(id)
    if (out.length >= max) break
  }
  return out
}

/* ── Showcase ───────────────────────────────────────────────────────────── */

/** Pinned on a profile: up to SHOWCASE_MAX of these, in order. */
export type ShowcaseEntry = { kind: 'badge'; id: BadgeId } | { kind: 'item'; id: number }

export const SHOWCASE_MAX = 3

/**
 * A stored User.showcase value as entries: anything malformed, unknown or
 * repeated is dropped, and the list is cut at SHOWCASE_MAX. Ownership is not
 * checked here (the server does that against the inventory and badges).
 */
export function parseShowcase(raw: unknown): ShowcaseEntry[] {
  if (!Array.isArray(raw)) return []
  const out: ShowcaseEntry[] = []
  const seen = new Set<string>()
  for (const e of raw) {
    if (!e || typeof e !== 'object') continue
    const { kind, id } = e as { kind?: unknown; id?: unknown }
    let entry: ShowcaseEntry | null = null
    if (kind === 'badge' && isBadgeId(id)) entry = { kind: 'badge', id }
    else if (kind === 'item' && typeof id === 'number' && Number.isInteger(id) && id > 0) entry = { kind: 'item', id }
    if (!entry) continue
    const key = `${entry.kind}:${entry.id}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(entry)
    if (out.length >= SHOWCASE_MAX) break
  }
  return out
}
