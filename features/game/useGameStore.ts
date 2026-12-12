import { create } from 'zustand'
import { ROUNDS_PER_GAME, type Building } from '@/lib/constants'
import { type GameSettings } from '@/lib/gameSettings'
import type { SummaryBoost } from './GameSummary'
import { preferredPanoramaWidth, panoramaVariantUrl } from './panoramaVariant'
import { cancelSoloPreload, claimSoloRound, preloadSoloRound } from './panoramaPreload'

export interface RoundResult {
  roundNumber: number
  score: number
  distance: number | null
  wrongFloor: boolean
  correctX: number
  correctY: number
  correctFloor: number
  correctBuilding: Building
  correctName: string
  guessedX: number
  guessedY: number
  guessedFloor: number
  guessedBuilding: Building
  /** The server got the guess after the round's time limit plus grace. */
  timedOut?: boolean
  /** The clock ran out with no guess sent: an empty round, no pin to draw. */
  skipped?: boolean
  /** The round's opaque image URL, for the summary's thumbnails. */
  imageUrl?: string
}

export interface PanoramaInfo {
  /**
   * Where to fetch the sphere. An opaque `/api/game/panorama/<token>` URL: the
   * round deliberately no longer carries the panorama's id or file path, since
   * either one identifies a pin in Eksploruj. See lib/panoramaToken.ts.
   */
  imageUrl: string
  roundNumber: number
  /**
   * What the viewer loads on this device: `imageUrl` with a `?w=` size from
   * features/game/panoramaVariant.ts, or `imageUrl` itself. Set by the store.
   */
  viewerUrl?: string
}

/** Why the game did not start, for the friendly screen in place of the loader. */
export interface GameLoadError {
  status: number | null
  message: string
}

function withViewerUrl(p: PanoramaInfo): PanoramaInfo {
  return { ...p, viewerUrl: panoramaVariantUrl(p.imageUrl, preferredPanoramaWidth()) }
}

function loadErrorFor(status: number | null): GameLoadError {
  switch (status) {
    case 422:
      return { status, message: 'Nie ma teraz panoram, z których da się ułożyć tę grę. Spróbuj innych ustawień albo wróć później.' }
    case 403:
      return { status, message: 'To konto nie może teraz grać.' }
    case 401:
      return { status, message: 'Sesja wygasła. Zaloguj się ponownie i zagraj jeszcze raz.' }
    case null:
      return { status, message: 'Brak połączenia z serwerem. Sprawdź internet i spróbuj jeszcze raz.' }
    default:
      return { status, message: 'Serwer nie wystartował gry. Spróbuj jeszcze raz za chwilę.' }
  }
}

type GamePhase = 'idle' | 'loading' | 'playing' | 'round-result' | 'finished'

/**
 * The `boost` block on the finish response. `SummaryBoost` is exported by
 * `GameSummary` as the shape of one currency's slice; the import above is
 * type-only, so nothing about the component reaches the store at runtime.
 */
export interface FinishBoost {
  xp?: SummaryBoost
  coins?: SummaryBoost
}

interface GameStore {
  sessionId: number | null
  totalRounds: number
  currentRound: number
  totalScore: number
  rounds: RoundResult[]
  currentPanorama: PanoramaInfo | null
  phase: GamePhase
  /** True while /api/game/round is handing out the next panorama. */
  advancing: boolean
  /** True while a guess is on its way to /api/game/guess. */
  submitting: boolean
  /** Set when /api/game/start failed; the page shows it instead of the loader. */
  loadError: GameLoadError | null
  coinsEarned: number
  gemsEarned: number
  xpEarned: number
  newLevel: number
  levelsGained: number
  /**
   * The authoritative `boost` block from `POST /api/game/finish`.
   *
   * Carried here rather than re-derived on the summary: the client can only
   * reconstruct the bonus as `xpEarned / liveMultiplier`, which invents a bonus
   * when the boost expired server-side but the client clock has not caught up,
   * and loses it entirely when the boost expires between the finish POST and
   * the render. `null` until a game is finished.
   */
  boost: FinishBoost | null
  /** What this game gave the player's class; null when they have none. */
  clan: { name: string; points: number } | null
  /**
   * When the current round's panorama reached this client, as `Date.now()`.
   * Set from the response that handed it out, so it is never earlier than the
   * server's own stamp; the client countdown uses it to stay inside the
   * server's deadline.
   */
  roundStartTime: number | null
  timePerRound: number

  startGame: (settings?: GameSettings) => Promise<void>
  submitGuess: (guessedX: number, guessedY: number, guessedFloor: number, guessedBuilding?: Building, skipped?: boolean) => Promise<void>
  /** Resolves false when the next round could not be fetched (still on the result screen). */
  advanceRound: () => Promise<boolean>
  finishGame: () => Promise<void>
  reset: () => void
}

const initialState = {
  sessionId: null,
  totalRounds: ROUNDS_PER_GAME,
  currentRound: 1,
  totalScore: 0,
  rounds: [],
  currentPanorama: null,
  phase: 'idle' as GamePhase,
  advancing: false,
  submitting: false,
  loadError: null as GameLoadError | null,
  coinsEarned: 0,
  gemsEarned: 0,
  xpEarned: 0,
  newLevel: 1,
  levelsGained: 0,
  boost: null as FinishBoost | null,
  clan: null as { name: string; points: number } | null,
  roundStartTime: null,
  timePerRound: 0,
}

export const useGameStore = create<GameStore>((set, get) => ({
  ...initialState,

  startGame: async (settings) => {
    cancelSoloPreload()
    set({ phase: 'loading', loadError: null })
    let status: number | null = null
    try {
      const res = await fetch('/api/game/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'solo',
          rounds: settings?.rounds ?? ROUNDS_PER_GAME,
          gamemode: settings?.gamemode ?? 'standard',
          modifiers: settings?.modifiers ?? [],
          timePerRound: settings?.timePerRound ?? 0,
        }),
      })
      status = res.status
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      set({
        sessionId: data.sessionId,
        totalRounds: data.totalRounds,
        currentPanorama: withViewerUrl(data.firstPanorama as PanoramaInfo),
        phase: 'playing',
        rounds: [],
        totalScore: 0,
        currentRound: 1,
        roundStartTime: Date.now(),
        timePerRound: settings?.timePerRound ?? 0,
      })
    } catch {
      // Back to idle with a reason, so the page can say what happened and
      // offer a way out instead of spinning on "Ładowanie gry" forever.
      set({ phase: 'idle', loadError: loadErrorFor(status) })
    }
  },

  submitGuess: async (guessedX, guessedY, guessedFloor, guessedBuilding = 'WF-1', skipped = false) => {
    const { sessionId, currentRound, roundStartTime, submitting, phase } = get()
    // One guess per round: a held Space bar, a double tap and the clock
    // running out can all land in the same instant.
    if (!sessionId || submitting || phase !== 'playing') return
    const timeTakenMs = roundStartTime ? Date.now() - roundStartTime : undefined

    set({ submitting: true })
    let data: Record<string, unknown>
    try {
      const res = await fetch('/api/game/guess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, roundNumber: currentRound, guessedX, guessedY, guessedFloor, guessedBuilding, timeTakenMs, skipped }),
      })
      data = await res.json()
      if (!res.ok) return
    } catch {
      return
    } finally {
      set({ submitting: false })
    }

    const result: RoundResult = {
      roundNumber: currentRound,
      score: data.score as number,
      distance: data.distance as number | null,
      wrongFloor: data.wrongFloor as boolean,
      correctX: data.correctX as number,
      correctY: data.correctY as number,
      correctFloor: data.correctFloor as number,
      correctBuilding: (data.correctBuilding ?? 'WF-1') as Building,
      correctName: data.correctName as string,
      guessedX,
      guessedY,
      // -1 draws no "Ty" pin: a round the clock ended has no guess to show.
      guessedFloor: skipped ? -1 : guessedFloor,
      guessedBuilding,
      timedOut: data.timedOut === true,
      skipped,
      imageUrl: get().currentPanorama?.imageUrl,
    }

    // Keep currentPanorama unchanged so round-result shows the same panorama
    // the player guessed. The next one is fetched by advanceRound.
    set((s) => ({
      rounds: [...s.rounds, result],
      totalScore: s.totalScore + (data.score as number),
      phase: 'round-result',
    }))

    // While the player reads the result, fetch the next sphere sealed. This
    // does not hand the round out, so its clock does not start (see
    // features/game/panoramaPreload.ts).
    if (currentRound < get().totalRounds) preloadSoloRound(sessionId, currentRound + 1, preferredPanoramaWidth())
  },

  advanceRound: async () => {
    const { sessionId, advancing, currentRound, totalRounds } = get()
    if (!sessionId || advancing || currentRound >= totalRounds) return false
    set({ advancing: true })
    try {
      // The next panorama is handed out only now, and the server starts that
      // round's clock when it does (app/api/game/round/route.ts).
      const res = await fetch('/api/game/round', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      })
      const data = await res.json()
      if (!res.ok || !data.panorama) throw new Error(data.error ?? 'round')
      // Stamped now, before the preload is unsealed: the server's clock is
      // already running, and the client's cap must not start any later.
      const handedOutAt = Date.now()
      const next = withViewerUrl(data.panorama as PanoramaInfo)
      // The round is handed out, so the preload's key is available. If the
      // sealed download is done (or nearly), the viewer gets it from memory.
      await claimSoloRound(sessionId, currentRound + 1, next.viewerUrl ?? next.imageUrl)
      set((s) => ({
        currentRound: s.currentRound + 1,
        phase: 'playing',
        roundStartTime: handedOutAt,
        currentPanorama: next,
        advancing: false,
      }))
      return true
    } catch {
      // Stay on the result screen; the button can be pressed again.
      set({ advancing: false })
      return false
    }
  },

  finishGame: async () => {
    const { sessionId } = get()
    if (!sessionId) return
    const { timePerRound } = get()
    const res = await fetch('/api/game/finish', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId, timePerRound }) })
    const data = await res.json()
    if (!res.ok) return
    set({
      phase: 'finished',
      coinsEarned: data.coinsEarned,
      gemsEarned: data.gemsEarned ?? 0,
      xpEarned: data.xpEarned,
      newLevel: data.newLevel,
      levelsGained: data.levelsGained,
      boost: (data.boost as FinishBoost | undefined) ?? null,
      clan: data.clan ?? null,
    })
  },

  reset: () => {
    cancelSoloPreload()
    set(initialState)
  },
}))
