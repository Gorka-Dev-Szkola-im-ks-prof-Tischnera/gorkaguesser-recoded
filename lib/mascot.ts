/**
 * Which line Gorek says, and which face he pulls.
 *
 * Client-only and stateless on the server by design: docs/archive/ROADMAP.md records the
 * decision that there is no `/api/mascot`, because nothing here is worth
 * currency, so a round trip would buy latency and nothing else. Everything is
 * derived from state the client already holds (AppStateProvider) plus a
 * localStorage counter.
 *
 * Line choice is seeded from the UTC day, so re-rendering or navigating between
 * pages does not reshuffle what he is saying mid-visit — but the script does
 * change tomorrow.
 */

import { mulberry32, dayHash } from '@/lib/rng'
import { utcDayKey } from '@/lib/dayUtils'
import { MASCOT_LINES, type MascotBucket } from '@/lib/mascotLines'
import type { GGArtKey } from '@/lib/ggAssets'

export interface MascotContext {
  /** Streak as it should be displayed — 0 when the run is already broken. */
  streak: number
  /** Longest run ever, for the milestone lines. */
  best: number
  /** True once the player has done something today that counts. */
  touchedToday: boolean
  /** Any consumable boost currently running. */
  boostActive: boolean
  /** Set right after a ceremony or a match so he can react to it. */
  lastEvent: 'chest' | 'win' | 'loss' | null
  /** Local hour, 0-23. */
  hour: number
  /** How many times the player has poked him this session. */
  pokes: number
  /** First time this browser has ever seen him. */
  firstVisit: boolean
}

/** Every seventh day is worth saying something about. */
export function isStreakMilestone(streak: number): boolean {
  return streak > 0 && streak % 7 === 0
}

/**
 * Pick the bucket. This is priority order: the first match wins, so the things
 * worth interrupting for sit at the top and small talk at the bottom.
 */
export function pickBucket(ctx: MascotContext): MascotBucket {
  if (ctx.firstVisit) return 'firstVisit'

  // Poking him is its own conversation, and it has to outrank the greeting or
  // clicking twice would just repeat "no cześć".
  if (ctx.pokes >= 1) {
    if (ctx.pokes >= 5 && ctx.pokes % 5 === 0) return 'rare'
    return 'idlePoke'
  }

  if (ctx.lastEvent === 'chest') return 'postChest'
  if (ctx.lastEvent === 'win') return 'postWin'
  if (ctx.lastEvent === 'loss') return 'postLoss'

  if (isStreakMilestone(ctx.streak) && ctx.touchedToday) return 'streakMilestone'

  // The one genuinely useful thing he does: the run is alive, today is still
  // empty, and the day is running out.
  if (ctx.streak > 0 && !ctx.touchedToday && ctx.hour >= 16) return 'streakAtRisk'

  if (ctx.boostActive) return 'boostActive'
  if (ctx.streak >= 2) return 'streakAlive'

  if (ctx.hour < 10) return 'greetingMorning'
  if (ctx.hour >= 21) return 'greetingNight'
  return 'greetingDay'
}

/** Faces. Every value is a real key in the ggAssets manifest. */
const BUCKET_ART: Record<MascotBucket, GGArtKey> = {
  firstVisit: 'blobIdleSm',
  streakAtRisk: 'blobNervousSm',
  streakMilestone: 'blobCelebrateSm',
  streakAlive: 'blobCoolSm',
  boostActive: 'blobMoneySm',
  postChest: 'blobMoneySm',
  postWin: 'blobCelebrateSm',
  postLoss: 'blobSadSm',
  greetingMorning: 'blobSleepingSm',
  greetingDay: 'blobIdleSm',
  greetingNight: 'blobGhostSm',
  idlePoke: 'blobLaughingSm',
  rare: 'blobShockedSm',
}

export interface MascotLine {
  bucket: MascotBucket
  text: string
  art: GGArtKey
}

/** Fill `{streak}` / `{best}` so one line works at every value. */
function fill(template: string, ctx: MascotContext): string {
  return template
    .split('{streak}').join(String(ctx.streak))
    .split('{best}').join(String(Math.max(ctx.best, ctx.streak)))
}

/**
 * The line to show right now.
 *
 * Seeded by (day, bucket, pokes): stable across re-renders, but it advances
 * every time the player actually clicks.
 */
export function pickLine(ctx: MascotContext, dayKey: string = utcDayKey()): MascotLine {
  const bucket = pickBucket(ctx)
  const pool = MASCOT_LINES[bucket]
  const rnd = mulberry32(dayHash(`${dayKey}:${bucket}`, ctx.pokes))
  const text = pool[Math.floor(rnd() * pool.length) % pool.length]
  return { bucket, text: fill(text, ctx), art: BUCKET_ART[bucket] }
}

/* ------------------------------------------------------------- preference -- */

export type MascotPreference = 'on' | 'minimal' | 'off'

export const MASCOT_PREF_KEY = 'gg-mascot'
export const MASCOT_SEEN_KEY = 'gg-mascot-seen'

/**
 * localStorage throws outright in some privacy modes rather than returning
 * null, so every access here is wrapped. A mascot preference is never worth
 * breaking a page render over.
 */
export function readMascotPreference(): MascotPreference {
  if (typeof window === 'undefined') return 'on'
  try {
    const raw = window.localStorage.getItem(MASCOT_PREF_KEY)
    return raw === 'off' || raw === 'minimal' || raw === 'on' ? raw : 'on'
  } catch {
    return 'on'
  }
}

export function writeMascotPreference(value: MascotPreference): void {
  try {
    window.localStorage.setItem(MASCOT_PREF_KEY, value)
  } catch {
    /* private mode — the preference simply does not persist */
  }
  notifyMascotPreference()
}

/* ---------------------------------------------------------- subscription -- */

/**
 * A minimal external store, so the dock can read the preference through
 * `useSyncExternalStore` instead of a mount effect.
 *
 * That is not stylistic: this repo lints `react-hooks/set-state-in-effect` as an
 * error, and the usual "read localStorage in a mount effect and setState" shape
 * trips it. `useSyncExternalStore` also gives a proper server snapshot, which is
 * what keeps the first paint from disagreeing with hydration when the player has
 * the mascot switched off.
 */
const listeners = new Set<() => void>()

export function subscribeMascotPreference(cb: () => void): () => void {
  listeners.add(cb)
  if (typeof window !== 'undefined') window.addEventListener('storage', cb)
  return () => {
    listeners.delete(cb)
    if (typeof window !== 'undefined') window.removeEventListener('storage', cb)
  }
}

function notifyMascotPreference(): void {
  for (const cb of listeners) cb()
}

/** Server snapshot: assume "on" so SSR and a default client agree. */
export function mascotPreferenceServerSnapshot(): MascotPreference {
  return 'on'
}

/** Defaults to "seen" during SSR so the intro line never flashes on hydration. */
export function readHasSeenMascot(): boolean {
  if (typeof window === 'undefined') return true
  try {
    return window.localStorage.getItem(MASCOT_SEEN_KEY) === '1'
  } catch {
    return true
  }
}

export function markMascotSeen(): void {
  try {
    window.localStorage.setItem(MASCOT_SEEN_KEY, '1')
  } catch {
    /* ignore */
  }
}
