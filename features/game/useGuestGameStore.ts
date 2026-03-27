import { create } from 'zustand'
import { ROUNDS_PER_GAME } from '@/lib/constants'
import { calculateRoundScore } from '@/lib/scoreUtils'
import type { RoundResult } from './useGameStore'

interface GuestPanorama {
  id: number
  panoramaPath: string
  floor: number
  x: number
  y: number
  name: string
}

interface GuestPanoramaInfo {
  id: number
  panoramaPath: string
  roundNumber: number
}

type GamePhase = 'idle' | 'loading' | 'playing' | 'round-result' | 'finished'

interface GuestGameStore {
  panoramaList: GuestPanorama[]
  totalRounds: number
  currentRound: number
  totalScore: number
  rounds: RoundResult[]
  currentPanorama: GuestPanoramaInfo | null
  phase: GamePhase
  coinsEarned: number
  xpEarned: number
  levelsGained: number
  roundStartTime: number | null

  startGame: () => Promise<void>
  submitGuess: (guessedX: number, guessedY: number, guessedFloor: number) => Promise<void>
  advanceRound: () => void
  finishGame: () => Promise<void>
  reset: () => void
}

const initialState = {
  panoramaList: [],
  totalRounds: ROUNDS_PER_GAME,
  currentRound: 1,
  totalScore: 0,
  rounds: [],
  currentPanorama: null,
  phase: 'idle' as GamePhase,
  coinsEarned: 0,
  xpEarned: 0,
  levelsGained: 0,
  roundStartTime: null,
}

export const useGuestGameStore = create<GuestGameStore>((set, get) => ({
  ...initialState,

  startGame: async () => {
    set({ phase: 'loading' })
    try {
      const res = await fetch('/api/game/guest-panoramas')
      if (!res.ok) throw new Error('Failed to load panoramas')
      const { panoramas } = await res.json()
      if (!panoramas?.length) throw new Error('No panoramas')
      set({
        panoramaList: panoramas,
        totalRounds: panoramas.length,
        currentPanorama: { id: panoramas[0].id, panoramaPath: panoramas[0].panoramaPath, roundNumber: 1 },
        phase: 'playing',
        rounds: [],
        totalScore: 0,
        currentRound: 1,
        roundStartTime: Date.now(),
      })
    } catch {
      set({ phase: 'idle' })
    }
  },

  submitGuess: async (guessedX, guessedY, guessedFloor) => {
    const { panoramaList, currentRound } = get()
    const pano = panoramaList[currentRound - 1]
    if (!pano) return

    const { score, distance, wrongFloor } = calculateRoundScore(guessedFloor, guessedX, guessedY, pano.floor, pano.x, pano.y)

    const result: RoundResult = {
      roundNumber: currentRound,
      score,
      distance: wrongFloor ? null : distance,
      wrongFloor,
      correctX: pano.x,
      correctY: pano.y,
      correctFloor: pano.floor,
      correctName: pano.name,
      guessedX,
      guessedY,
      guessedFloor,
    }

    const isLastRound = currentRound >= panoramaList.length
    const nextPano = !isLastRound ? panoramaList[currentRound] : null

    set((s) => ({
      rounds: [...s.rounds, result],
      totalScore: s.totalScore + score,
      phase: 'round-result',
      currentPanorama: nextPano
        ? { id: nextPano.id, panoramaPath: nextPano.panoramaPath, roundNumber: currentRound + 1 }
        : s.currentPanorama,
    }))

    if (isLastRound) {
      get().finishGame()
    }
  },

  advanceRound: () => {
    set((s) => ({ currentRound: s.currentRound + 1, phase: 'playing', roundStartTime: Date.now() }))
  },

  finishGame: async () => {
    set({ phase: 'finished' })
  },

  reset: () => set(initialState),
}))
