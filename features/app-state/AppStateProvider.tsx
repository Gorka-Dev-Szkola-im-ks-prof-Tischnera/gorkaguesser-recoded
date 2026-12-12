'use client'

/**
 * AppStateProvider — one live copy of the player's headline numbers.
 *
 * WHY
 * The (app) layout is a server component, so the numbers it renders into the
 * GameHud (coins, gems, level and the XP inside it) are frozen at the moment
 * that layout last ran.
 * Layouts do NOT re-run on client-side navigation between sibling pages, so
 * after a purchase, a claimed chest or a finished round the bar kept showing
 * stale values until a hard reload. This context keeps one client-side copy
 * that any feature can `bump()` optimistically and `sync()` against the server.
 *
 * ZERO EXTRA QUERIES
 * The seed comes straight from the `prisma.user.findUnique` the layout already
 * runs — the select was merely widened with the boost/streak columns. Nothing
 * here fetches on mount, on an interval or on navigation.
 *
 * GUESTS
 * `/shop`, `/leaderboard`, `/search` and `/profile/[username]` render this
 * layout for logged-out visitors. `sync()` is a no-op unless `isAuthenticated`,
 * so an anonymous page view never produces a 401.
 *
 * DOM
 * This provider renders `children` and nothing else — no wrapper element. That
 * is deliberate: any element between the layout and the navs would be a chance
 * for someone to add `transform` / `filter` / `will-change` and silently
 * re-anchor the fixed GameDock and every `position: fixed` modal below it.
 *
 * FLY TARGETS
 * The GameHud's wallet halves and level ring carry
 * `data-gg-fly-target="coins" | "gems" | "xp"`. A reward-flight animation can
 * resolve them with `document.querySelector('[data-gg-fly-target="coins"]')`.
 * They show at every width, but a screen can hide the whole HUD
 * (`<HideShellChrome hud />`), and then they measure 0×0: callers must still
 * fall back to a screen-edge anchor.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

/** The only authenticated read this provider ever performs. */
const PROFILE_ENDPOINT = '/api/profile'

/* -------------------------------------------------------------- types --- */

export interface GGBoost {
  /** True while the boost is running; flips itself off when it expires. */
  active: boolean
  /** The live multiplier — collapses to 1 the moment the boost is over. */
  multiplier: number
  /** Epoch ms the boost ends at, or null when the player has none. */
  endsAt: number | null
}

/** Everything the layout hands over, already serialisable (no Date objects). */
export interface AppStateSeed {
  coins: number
  gems: number
  level: number
  /** XP inside the current level (`User.experience`), for the HUD's level ring. */
  experience: number
  /** Daily-login streak (`dailyStreak`). */
  streak: number
  xpBoostEndsAt: number | null
  xpBoostMultiplier: number
  coinsBoostEndsAt: number | null
  coinsBoostMultiplier: number
  isAuthenticated: boolean
  /**
   * The equipped guess pin's effect key (components/guessPins.tsx), or null.
   *
   * Not a counter: nothing bumps it and `sync()` does not refetch it, so a pin
   * equipped in the shop shows up on the plan after the layout re-runs. It
   * rides along here because the floor plan is a client component several
   * levels below a server layout, and the layout is the only place that
   * already resolves an equipped cosmetic to its effect key.
   */
  pinEffect: string | null
  /** `Date.now()` on the server at render — keeps SSR and hydration agreeing. */
  serverNow: number
}

/** Signed deltas for optimistic updates: `bump({ coins: -250, gems: 1 })`. */
export interface AppStateDelta {
  coins?: number
  gems?: number
  level?: number
  /** XP inside the level. Send it with `level` after a level-up: it does not roll over by itself. */
  experience?: number
  streak?: number
}

export interface AppStateValue {
  coins: number
  gems: number
  level: number
  /** XP inside the current level; pair it with `level` (lib/levelUtils xpProgress). */
  experience: number
  streak: number
  xpBoost: GGBoost
  coinsBoost: GGBoost
  isAuthenticated: boolean
  /** The equipped guess pin's effect key, or null. See `AppStateSeed`. */
  pinEffect: string | null
  /** Apply a signed delta locally, right now, without waiting on the server. */
  bump: (delta: AppStateDelta) => void
  /** Re-read the authoritative numbers. No-op for guests; de-duplicated. */
  sync: () => Promise<void>
}

/* ------------------------------------------------------------ internals -- */

interface Counters {
  coins: number
  gems: number
  level: number
  experience: number
  streak: number
  xpEndsAt: number | null
  xpMultiplier: number
  coinsEndsAt: number | null
  coinsMultiplier: number
}

function seedToCounters(seed: AppStateSeed): Counters {
  return {
    coins: seed.coins,
    gems: seed.gems,
    level: seed.level,
    experience: seed.experience,
    streak: seed.streak,
    xpEndsAt: seed.xpBoostEndsAt,
    xpMultiplier: seed.xpBoostMultiplier,
    coinsEndsAt: seed.coinsBoostEndsAt,
    coinsMultiplier: seed.coinsBoostMultiplier,
  }
}

function sameCounters(a: Counters, b: Counters): boolean {
  return (
    a.coins === b.coins &&
    a.gems === b.gems &&
    a.level === b.level &&
    a.experience === b.experience &&
    a.streak === b.streak &&
    a.xpEndsAt === b.xpEndsAt &&
    a.xpMultiplier === b.xpMultiplier &&
    a.coinsEndsAt === b.coinsEndsAt &&
    a.coinsMultiplier === b.coinsMultiplier
  )
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

/** ISO string / epoch ms / explicit null from JSON → epoch ms or null. */
function asEndsAt(value: unknown, fallback: number | null): number | null {
  if (value === null) return null
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const parsed = Date.parse(value)
    return Number.isNaN(parsed) ? fallback : parsed
  }
  return fallback
}

const AppStateContext = createContext<AppStateValue | null>(null)

/* ------------------------------------------------------------ provider -- */

export default function AppStateProvider({
  children,
  ...seed
}: AppStateSeed & { children: ReactNode }) {
  const {
    coins: seedCoins,
    gems: seedGems,
    level: seedLevel,
    experience: seedExperience,
    streak: seedStreak,
    xpBoostEndsAt,
    xpBoostMultiplier,
    coinsBoostEndsAt,
    coinsBoostMultiplier,
    isAuthenticated,
    pinEffect,
    serverNow,
  } = seed

  const [counters, setCounters] = useState<Counters>(() => seedToCounters(seed))
  // Only used to expire boosts. Seeded with the server's clock so the server
  // render and the hydration render agree on `active`.
  const [now, setNow] = useState(serverNow)

  // Re-seed whenever the server hands down different numbers (a hard load, a
  // route change that re-runs the layout, a router.refresh()). The server is
  // authoritative there, so it wins over any optimistic bump or sync. Done
  // during render, React's "adjust state when a prop changes" pattern, rather
  // than in an effect that would paint the stale numbers once first. Compared
  // against the last seed, not the live counters, so a re-render with the same
  // seed never undoes a bump; on mount the two are equal and nothing happens.
  const seeded: Counters = {
    coins: seedCoins,
    gems: seedGems,
    level: seedLevel,
    experience: seedExperience,
    streak: seedStreak,
    xpEndsAt: xpBoostEndsAt,
    xpMultiplier: xpBoostMultiplier,
    coinsEndsAt: coinsBoostEndsAt,
    coinsMultiplier: coinsBoostMultiplier,
  }
  const [lastSeed, setLastSeed] = useState<Counters>(seeded)
  if (!sameCounters(lastSeed, seeded)) {
    setLastSeed(seeded)
    setCounters(seeded)
  }

  // One timer, armed only while a boost is still running, that fires once at
  // the earliest expiry. No polling, and it stops as soon as nothing is live.
  const { xpEndsAt, coinsEndsAt } = counters
  useEffect(() => {
    const pending = [xpEndsAt, coinsEndsAt].filter(
      (endsAt): endsAt is number => endsAt !== null && endsAt > now,
    )
    if (pending.length === 0) return
    const delay = Math.min(
      Math.max(0, Math.min(...pending) - Date.now()) + 250,
      2_147_483_000, // setTimeout tops out at ~24.8 days
    )
    const timer = setTimeout(() => setNow(Date.now()), delay)
    return () => clearTimeout(timer)
  }, [xpEndsAt, coinsEndsAt, now])

  const bump = useCallback((delta: AppStateDelta) => {
    setCounters((prev) => ({
      ...prev,
      coins: Math.max(0, prev.coins + (delta.coins ?? 0)),
      gems: Math.max(0, prev.gems + (delta.gems ?? 0)),
      level: Math.max(1, prev.level + (delta.level ?? 0)),
      experience: Math.max(0, prev.experience + (delta.experience ?? 0)),
      streak: Math.max(0, prev.streak + (delta.streak ?? 0)),
    }))
  }, [])

  const syncing = useRef(false)
  const sync = useCallback(async () => {
    // Guests never hit an authenticated endpoint — no 401 per anonymous view.
    if (!isAuthenticated || syncing.current) return
    syncing.current = true
    try {
      const res = await fetch(PROFILE_ENDPOINT, {
        cache: 'no-store',
        credentials: 'same-origin',
      })
      if (!res.ok) return
      const payload: unknown = await res.json()
      if (!payload || typeof payload !== 'object') return
      const data = payload as Record<string, unknown>
      setCounters((prev) => ({
        coins: asNumber(data.coins, prev.coins),
        gems: asNumber(data.gems, prev.gems),
        level: asNumber(data.level, prev.level),
        experience: asNumber(data.experience, prev.experience),
        // Not part of the profile payload today; keep the seeded value.
        streak: asNumber(data.dailyStreak, prev.streak),
        xpEndsAt: asEndsAt(data.xpBoostActiveUntil, prev.xpEndsAt),
        xpMultiplier: asNumber(data.xpBoostMultiplier, prev.xpMultiplier),
        coinsEndsAt: asEndsAt(data.coinsBoostActiveUntil, prev.coinsEndsAt),
        coinsMultiplier: asNumber(data.coinsBoostMultiplier, prev.coinsMultiplier),
      }))
      setNow(Date.now())
    } catch {
      // Offline or aborted — keep the last known numbers rather than zeroing.
    } finally {
      syncing.current = false
    }
  }, [isAuthenticated])

  const value = useMemo<AppStateValue>(() => {
    const xpActive = counters.xpEndsAt !== null && counters.xpEndsAt > now
    const coinsActive = counters.coinsEndsAt !== null && counters.coinsEndsAt > now
    return {
      coins: counters.coins,
      gems: counters.gems,
      level: counters.level,
      experience: counters.experience,
      streak: counters.streak,
      xpBoost: {
        active: xpActive,
        multiplier: xpActive ? counters.xpMultiplier : 1,
        endsAt: counters.xpEndsAt,
      },
      coinsBoost: {
        active: coinsActive,
        multiplier: coinsActive ? counters.coinsMultiplier : 1,
        endsAt: counters.coinsEndsAt,
      },
      isAuthenticated,
      pinEffect,
      bump,
      sync,
    }
  }, [counters, now, isAuthenticated, pinEffect, bump, sync])

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

/* ---------------------------------------------------------------- hooks -- */

/** Read the live app state. Throws outside the (app) layout. */
export function useAppState(): AppStateValue {
  const value = useContext(AppStateContext)
  if (!value) throw new Error('useAppState must be used inside <AppStateProvider>')
  return value
}

/**
 * Same, but returns null outside the provider — for shared chrome that can also
 * render in layouts without it (GameHud falls back to its server props).
 */
export function useAppStateOptional(): AppStateValue | null {
  return useContext(AppStateContext)
}
