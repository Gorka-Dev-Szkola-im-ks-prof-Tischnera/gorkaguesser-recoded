import { create } from 'zustand'
import { ROUNDS_PER_GAME, type Building } from '@/lib/constants'
import { type GameSettings } from '@/lib/gameSettings'
import type { SummaryBoost } from './GameSummary'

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
}

export interface PanoramaInfo {
  /**
   * Where to fetch the sphere. An opaque `/api/game/panorama/<token>` URL: the
   * round deliberately no longer carries the panorama's id or file path, since
   * either one identifies a pin in Eksploruj. See lib/panoramaToken.ts.
   */
  imageUrl: string
  roundNumber: number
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
  nextPanorama: PanoramaInfo | null
  phase: GamePhase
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
  roundStartTime: number | null
  timePerRound: number

  startGame: (settings?: GameSettings) => Promise<void>
  submitGuess: (guessedX: number, guessedY: number, guessedFloor: number, guessedBuilding?: Building, skipped?: boolean) => Promise<void>
  advanceRound: () => void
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
  nextPanorama: null,
  phase: 'idle' as GamePhase,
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
    set({ phase: 'loading' })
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
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      set({
        sessionId: data.sessionId,
        totalRounds: data.totalRounds,
        currentPanorama: data.firstPanorama,
        phase: 'playing',
        rounds: [],
        totalScore: 0,
        currentRound: 1,
        roundStartTime: Date.now(),
        timePerRound: settings?.timePerRound ?? 0,
      })
    } catch {
      set({ phase: 'idle' })
    }
  },

  submitGuess: async (guessedX, guessedY, guessedFloor, guessedBuilding = 'WF-1', skipped = false) => {
    const { sessionId, currentRound, roundStartTime } = get()
    if (!sessionId) return
    const timeTakenMs = roundStartTime ? Date.now() - roundStartTime : undefined

    const res = await fetch('/api/game/guess', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, roundNumber: currentRound, guessedX, guessedY, guessedFloor, guessedBuilding, timeTakenMs, skipped }),
    })
    const data = await res.json()
    if (!res.ok) return

    const result: RoundResult = {
      roundNumber: currentRound,
      score: data.score,
      distance: data.distance,
      wrongFloor: data.wrongFloor,
      correctX: data.correctX,
      correctY: data.correctY,
      correctFloor: data.correctFloor,
      correctBuilding: (data.correctBuilding ?? 'WF-1') as Building,
      correctName: data.correctName,
      guessedX,
      guessedY,
      guessedFloor,
      guessedBuilding,
    }

    // Keep currentPanorama unchanged so round-result shows the same panorama the player guessed.
    // Store nextPanorama separately; advanceRound will apply it.
    set((s) => ({
      rounds: [...s.rounds, result],
      totalScore: s.totalScore + data.score,
      phase: 'round-result',
      nextPanorama: data.isLastRound ? null : (data.nextPanorama ?? null),
    }))
  },

  advanceRound: () => {
    set((s) => ({
      currentRound: s.currentRound + 1,
      phase: 'playing',
      roundStartTime: Date.now(),
      currentPanorama: s.nextPanorama ?? s.currentPanorama,
      nextPanorama: null,
    }))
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

  reset: () => set(initialState),
}))
