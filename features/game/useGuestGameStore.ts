import { create } from 'zustand'
import type { RoundResult } from './useGameStore'

/*
 * Client state for the logged-out guest game (/guest-game).
 *
 * Kept separate from useGameStore.ts on purpose: a guest has no account, so
 * there are no settings, modifiers, timers, boosts or rewards, and no
 * /api/game/finish call (finishGame is local only). The guest session is
 * identified by a random `sessionToken` returned by /api/game/guest/start
 * instead of the login cookie. The two stores share only the RoundResult
 * shape, so the same summary UI can render either.
 */

interface GuestPanoramaInfo {
  /** Opaque `/api/game/panorama/<token>` URL — see lib/panoramaToken.ts. */
  imageUrl: string
  roundNumber: number
}

type GamePhase = 'idle' | 'loading' | 'playing' | 'round-result' | 'finished'

interface GuestGameStore {
  sessionId: number | null
  /** Bearer secret for the guest session; the server rejects guesses without it. */
  sessionToken: string | null
  totalRounds: number
  currentRound: number
  totalScore: number
  rounds: RoundResult[]
  currentPanorama: GuestPanoramaInfo | null
  nextPanorama: GuestPanoramaInfo | null
  phase: GamePhase
  roundStartTime: number | null
  loadError: string | null

  startGame: () => Promise<void>
  submitGuess: (guessedX: number, guessedY: number, guessedFloor: number) => Promise<void>
  advanceRound: () => void
  finishGame: () => void
  reset: () => void
}

const initialState = {
  sessionId: null,
  sessionToken: null,
  totalRounds: 0,
  currentRound: 1,
  totalScore: 0,
  rounds: [],
  currentPanorama: null,
  nextPanorama: null,
  phase: 'idle' as GamePhase,
  roundStartTime: null,
  loadError: null as string | null,
}

export const useGuestGameStore = create<GuestGameStore>((set, get) => ({
  ...initialState,

  startGame: async () => {
    set({ phase: 'loading', loadError: null })
    try {
      const res = await fetch('/api/game/guest/start')
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error ?? `HTTP ${res.status}`)
      }
      const { sessionId, sessionToken, totalRounds, firstPanorama } = await res.json()
      set({
        sessionId,
        sessionToken,
        totalRounds,
        currentPanorama: firstPanorama,
        phase: 'playing',
        rounds: [],
        totalScore: 0,
        currentRound: 1,
        roundStartTime: Date.now(),
        loadError: null,
      })
    } catch (err) {
      set({ phase: 'idle', loadError: err instanceof Error ? err.message : 'Błąd serwera' })
    }
  },

  submitGuess: async (guessedX, guessedY, guessedFloor) => {
    const { sessionId, sessionToken, currentRound } = get()
    if (!sessionId || !sessionToken) return

    try {
      const res = await fetch('/api/game/guest/guess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, sessionToken, roundNumber: currentRound, guessedX, guessedY, guessedFloor }),
      })
      if (!res.ok) {
        set({ phase: 'round-result' })
        throw new Error('Guess submission failed')
      }
      const data = await res.json()

      const result: RoundResult = {
        roundNumber: currentRound,
        score: data.score,
        distance: data.wrongFloor ? null : data.distance,
        wrongFloor: data.wrongFloor,
        correctX: data.correctX,
        correctY: data.correctY,
        correctFloor: data.correctFloor,
        correctBuilding: (data.correctBuilding ?? 'WF-1') as import('@/lib/constants').Building,
        correctName: data.correctName,
        guessedX,
        guessedY,
        guessedFloor,
        guessedBuilding: 'WF-1' as import('@/lib/constants').Building,
      }

      set((s) => ({
        rounds: [...s.rounds, result],
        totalScore: s.totalScore + data.score,
        phase: 'round-result',
        nextPanorama: data.nextPanorama ?? null,
      }))
    } catch (err) {
      console.error('[guest guess]', err)
      set({ phase: 'playing' })
    }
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

  finishGame: () => set({ phase: 'finished' }),

  reset: () => set(initialState),
}))
