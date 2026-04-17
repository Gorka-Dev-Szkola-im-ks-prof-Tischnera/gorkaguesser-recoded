import { create } from 'zustand'
import type { RoundResult } from './useGameStore'

interface GuestPanoramaInfo {
  id: number
  panoramaPath: string
  roundNumber: number
}

type GamePhase = 'idle' | 'loading' | 'playing' | 'round-result' | 'finished'

interface GuestGameStore {
  sessionId: number | null
  totalRounds: number
  currentRound: number
  totalScore: number
  rounds: RoundResult[]
  currentPanorama: GuestPanoramaInfo | null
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
  totalRounds: 0,
  currentRound: 1,
  totalScore: 0,
  rounds: [],
  currentPanorama: null,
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
      const { sessionId, totalRounds, firstPanorama } = await res.json()
      set({
        sessionId,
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
    const { sessionId, currentRound } = get()
    if (!sessionId) return

    try {
      const res = await fetch('/api/game/guest/guess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, roundNumber: currentRound, guessedX, guessedY, guessedFloor }),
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
        // Always show round-result so the user sees their score;
        // the page's handleNext will transition to 'finished' on the last round.
        phase: 'round-result',
        currentPanorama: data.nextPanorama ?? s.currentPanorama,
      }))
    } catch (err) {
      console.error('[guest guess]', err)
      set({ phase: 'playing' })
    }
  },

  advanceRound: () => {
    set((s) => ({ currentRound: s.currentRound + 1, phase: 'playing', roundStartTime: Date.now() }))
  },

  finishGame: () => set({ phase: 'finished' }),

  reset: () => set(initialState),
}))
