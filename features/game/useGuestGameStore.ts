import { create } from 'zustand'
import type { Building } from '@/lib/constants'
import { preloadPlainPanorama } from './panoramaPreload'
import { panoramaVariantUrl, preferredPanoramaWidth } from './panoramaVariant'
import { forgetGame, keepGame } from './savedGame'
import type { GameLoadError, PanoramaInfo, RoundResult } from './useGameStore'

/**
 * The game without an account (/guest-game). Kept apart from useGameStore.ts on purpose: a guest has no settings, no clock and no
 * rewards, so there is nothing to finish on the server. The session is identified by a random `sessionToken` from /api/game/guest/start
 * instead of the login cookie. The results have the same shape, so both games share their screens.
 */

type GamePhase = 'idle' | 'loading' | 'playing' | 'round-result' | 'finished'

/** A guest's game as it is kept in this tab (features/game/savedGame.ts). */
export interface GuestSnapshot {
  sessionId: number | null
  /** Bearer secret for the guest session; the server rejects guesses without it. */
  sessionToken: string | null
  totalRounds: number
  currentRound: number
  totalScore: number
  rounds: RoundResult[]
  currentPanorama: PanoramaInfo | null
  nextPanorama: PanoramaInfo | null
  phase: GamePhase
}

interface GuestGameStore extends GuestSnapshot {
  loadError: GameLoadError | null
  /** True while a guess is on its way to the server. */
  submitting: boolean
  /** The game on the screen came from the copy in this tab. */
  resumed: boolean

  startGame: () => Promise<void>
  /** Brings back a game this tab has a copy of. Nothing has to be asked for: the copy holds the photo and there is no clock. */
  resumeGame: (saved: GuestSnapshot) => void
  /** Resolves false when the server did not get it; the round is still on then. */
  submitGuess: (x: number, y: number, floor: number, building?: Building) => Promise<boolean>
  advanceRound: () => void
  finishGame: () => void
  /** The page is gone, the copy in this tab stays. */
  park: () => void
  /** The game is over for good. */
  reset: () => void
}

const START: GuestSnapshot & Pick<GuestGameStore, 'loadError' | 'submitting' | 'resumed'> = {
  sessionId: null,
  sessionToken: null,
  totalRounds: 0,
  currentRound: 1,
  totalScore: 0,
  rounds: [],
  currentPanorama: null,
  nextPanorama: null,
  phase: 'idle',
  loadError: null,
  submitting: false,
  resumed: false,
}

const withViewerUrl = (p: PanoramaInfo | null | undefined): PanoramaInfo | null =>
  (p ? { ...p, viewerUrl: panoramaVariantUrl(p.imageUrl, preferredPanoramaWidth()) } : null)

function loadErrorFor(status: number | null): GameLoadError {
  switch (status) {
    case 429:
      return { status, message: 'Za dużo gier naraz z tego internetu. Odczekaj minutę i spróbuj jeszcze raz.' }
    case 503:
      return { status, message: 'Nie ma teraz panoram do gry bez konta. Zajrzyj za chwilę.' }
    case 409:
      return { status, message: 'Połączenie urwało się w środku rundy i tej gry nie da się dokończyć. Zagraj od nowa.' }
    default:
      return { status, message: 'Serwer nie wystartował gry. Sprawdź internet i spróbuj jeszcze raz.' }
  }
}

export const useGuestGameStore = create<GuestGameStore>((set, get) => {
  /** Changes the game and keeps a copy for a reload. */
  const go = (next: Partial<GuestGameStore>) => {
    set(next)
    const { sessionId, sessionToken, totalRounds, currentRound, totalScore, rounds, currentPanorama, nextPanorama, phase } = get()
    keepGame('guest', { sessionId, sessionToken, totalRounds, currentRound, totalScore, rounds, currentPanorama, nextPanorama, phase })
  }

  return {
    ...START,

    startGame: async () => {
      if (get().phase === 'loading') return
      forgetGame('guest')
      set({ ...START, phase: 'loading' })
      let status: number | null = null
      try {
        const res = await fetch('/api/game/guest/start')
        status = res.status
        const data = (await res.json()) as { sessionId: number; sessionToken: string; totalRounds: number; firstPanorama: PanoramaInfo }
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        // Left in the meantime: nobody is waiting for this game.
        if (get().phase !== 'loading') return
        const { sessionId, sessionToken, totalRounds, firstPanorama } = data
        go({ sessionId, sessionToken, totalRounds, currentPanorama: withViewerUrl(firstPanorama), phase: 'playing' })
      } catch {
        if (get().phase === 'loading') set({ phase: 'idle', loadError: loadErrorFor(status) })
      }
    },

    resumeGame: (saved) => set({ ...START, ...saved, resumed: true }),

    submitGuess: async (guessedX, guessedY, guessedFloor, guessedBuilding = 'WF-1') => {
      const { sessionId, sessionToken, currentRound, submitting, phase } = get()
      if (!sessionId || !sessionToken || submitting || phase !== 'playing') return true
      set({ submitting: true })
      try {
        const res = await fetch('/api/game/guest/guess', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId, sessionToken, roundNumber: currentRound, guessedX, guessedY, guessedFloor, guessedBuilding }),
        })
        const data = await res.json()
        if (get().sessionId !== sessionId) return true
        if (res.status === 409) {
          // The answer to an earlier try got lost, and the next photo with it.
          forgetGame('guest')
          set({ ...START, loadError: loadErrorFor(409) })
          return true
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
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
          imageUrl: get().currentPanorama?.imageUrl,
        }
        const nextPanorama = withViewerUrl(data.nextPanorama as PanoramaInfo | null)
        go({ rounds: [...get().rounds, result], totalScore: get().totalScore + result.score, phase: 'round-result', nextPanorama, submitting: false })
        // No clock in the guest game, so the next sphere can come down now, while the player reads this result.
        if (nextPanorama?.viewerUrl) preloadPlainPanorama(nextPanorama.viewerUrl)
        return true
      } catch {
        if (get().sessionId === sessionId) set({ submitting: false })
        return false
      }
    },

    advanceRound: () => {
      const { nextPanorama, currentRound, phase } = get()
      if (phase === 'round-result' && nextPanorama) go({ currentRound: currentRound + 1, phase: 'playing', currentPanorama: nextPanorama, nextPanorama: null })
    },

    finishGame: () => go({ phase: 'finished', resumed: false }),

    park: () => set(START),

    reset: () => {
      forgetGame('guest')
      set(START)
    },
  }
})
