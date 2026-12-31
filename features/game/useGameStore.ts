import { create } from 'zustand'
import type { PassStep } from '@/lib/apiTypes'
import type { Building } from '@/lib/constants'
import { DEFAULT_SETTINGS, soloRoundDeadlineMs, type GameSettings } from '@/lib/gameSettings'
import { cancelSoloPreload, claimSoloRound, preloadSoloRound } from './panoramaPreload'
import { preferredPanoramaWidth, panoramaVariantUrl } from './panoramaVariant'
import { forgetGame, keepGame } from './savedGame'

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
  /** The server has the guess, but its answer got lost on the way: the points of this round come with the end of the game. */
  lost?: boolean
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

/** One currency of the `boost` block of `POST /api/game/finish`: `base + bonus` is what was granted. */
export interface SummaryBoost {
  active: boolean
  multiplier: number
  base: number
  bonus: number
}

/** What the server gave for the game. It is the only source: the browser never works any of it out. */
export interface GameRewards {
  coins: number
  gems: number
  xp: number
  level: number
  levelsGained: number
  /** What a drunk boost was worth in this game. */
  boost: { xp?: SummaryBoost; coins?: SummaryBoost }
  /** What this game gave the player's class; null when they have none. */
  clan: { name: string; points: number } | null
  /** What this game did to the battle pass. */
  pass: PassStep | null
}

type GamePhase = 'idle' | 'loading' | 'playing' | 'round-result' | 'finished'

/** A game as it is kept in this tab, so a reload or a phone that dropped the page brings it back (features/game/savedGame.ts). */
export interface GameSnapshot {
  sessionId: number | null
  settings: GameSettings
  totalRounds: number
  currentRound: number
  totalScore: number
  rounds: RoundResult[]
  currentPanorama: PanoramaInfo | null
  phase: GamePhase
  /**
   * When the current round's panorama reached this client, as `Date.now()`.
   * Set from the response that handed it out, so it is never earlier than the
   * server's own stamp; the client countdown uses it to stay inside the
   * server's deadline.
   */
  roundStartTime: number | null
  /** When the round's clock runs out, once it has started. Null before that and in a round without a limit. */
  endsAt: number | null
  /** Null in a finished game: the server has paid, but its answer never reached us. */
  rewards: GameRewards | null
}

interface GameStore extends GameSnapshot {
  /** True while /api/game/round is handing out the next panorama, or /finish is counting. */
  advancing: boolean
  /** True while a guess is on its way to /api/game/guess. */
  submitting: boolean
  /** Set when /api/game/start failed; the page shows it instead of the loader. */
  loadError: GameLoadError | null
  /** The game on the screen came from the copy in this tab. An end that is looked at again does not play its show again. */
  resumed: boolean

  startGame: (settings: GameSettings) => Promise<void>
  /** Brings back a game this tab has a copy of (features/game/savedGame.ts). False when the server no longer has it. */
  resumeGame: (saved: GameSnapshot) => Promise<boolean>
  /** The photo is on the screen: the round's time starts now. */
  startClock: () => void
  /** Resolves false when the server did not get it; the round is still on then. */
  submitGuess: (x: number, y: number, floor: number, building?: Building, skipped?: boolean) => Promise<boolean>
  /** Resolves false when the next round could not be fetched (still on the result screen). */
  advanceRound: () => Promise<boolean>
  /** Resolves false when the server did not answer (still on the result screen, nothing is lost). */
  finishGame: () => Promise<boolean>
  /** The page is gone, the copy in this tab stays: whoever comes back goes on where they were. */
  park: () => void
  /** The game is over for good. */
  reset: () => void
}

const START: GameSnapshot & Pick<GameStore, 'advancing' | 'submitting' | 'loadError' | 'resumed'> = {
  sessionId: null,
  settings: DEFAULT_SETTINGS,
  totalRounds: DEFAULT_SETTINGS.rounds,
  currentRound: 1,
  totalScore: 0,
  rounds: [],
  currentPanorama: null,
  phase: 'idle',
  roundStartTime: null,
  endsAt: null,
  rewards: null,
  advancing: false,
  submitting: false,
  loadError: null,
  resumed: false,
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
      return { status, message: 'Zaloguj się jeszcze raz. Jeśli gra już trwała, wrócisz do tej samej rundy.' }
    case null:
      return { status, message: 'Brak połączenia z serwerem. Sprawdź internet i spróbuj jeszcze raz.' }
    default:
      return { status, message: 'Serwer nie wystartował gry. Spróbuj jeszcze raz za chwilę.' }
  }
}

/** A round the server has scored, but whose answer never reached this tab. */
const lostRound = (roundNumber: number, imageUrl?: string): RoundResult => ({
  roundNumber, score: 0, distance: null, wrongFloor: false, correctX: 0, correctY: 0, correctFloor: 1, correctBuilding: 'WF-1', correctName: '',
  guessedX: 0, guessedY: 0, guessedFloor: -1, guessedBuilding: 'WF-1', lost: true, imageUrl,
})

/** Posts and reads the answer. `data` is null when the server did not answer with a success. */
async function post(path: string, body: object): Promise<{ status: number | null; data: Record<string, unknown> | null }> {
  try {
    const res = await fetch(`/api/game/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    // A session that has ended is sent on to /login by the proxy, and that page answers 200.
    if (res.ok && res.redirected) return { status: 401, data: null }
    const data = (await res.json()) as Record<string, unknown>
    return { status: res.status, data: res.ok ? data : null }
  } catch {
    return { status: null, data: null }
  }
}

/**
 * The game of a signed-in player. It talks to /api/game/start, /guess, /round and /finish (the flow is described at the top of
 * app/api/game/start/route.ts); the screens only render its `phase`. The game without an account is useGuestGameStore.ts.
 */
export const useGameStore = create<GameStore>((set, get) => {
  /** Signed out in the meantime, in another tab for one. The copy in this tab stays, so the game goes on after signing in. */
  const signedOut = () => set({ ...START, loadError: loadErrorFor(401) })
  /** Changes the game and keeps a copy for a reload. */
  const go = (next: Partial<GameStore>) => {
    set(next)
    const { sessionId, settings, totalRounds, currentRound, totalScore, rounds, currentPanorama, phase, roundStartTime, endsAt, rewards } = get()
    keepGame('solo', { sessionId, settings, totalRounds, currentRound, totalScore, rounds, currentPanorama, phase, roundStartTime, endsAt, rewards })
  }

  return {
    ...START,

    startGame: async (settings) => {
      if (get().phase === 'loading') return
      cancelSoloPreload()
      forgetGame('solo')
      set({ ...START, settings, phase: 'loading' })
      const { status, data } = await post('start', { mode: 'solo', ...settings })
      // Left in the meantime: nobody is waiting for this game.
      if (get().phase !== 'loading') return
      if (!data) {
        // Back to idle with a reason, so the page can say what happened and offer a way out.
        set({ phase: 'idle', loadError: loadErrorFor(status) })
        return
      }
      go({
        sessionId: data.sessionId as number,
        totalRounds: data.totalRounds as number,
        currentPanorama: withViewerUrl(data.firstPanorama as PanoramaInfo),
        roundStartTime: Date.now(),
        phase: 'playing',
      })
    },

    resumeGame: async (saved) => {
      if (saved.phase !== 'playing') {
        set({ ...START, ...saved, resumed: true })
        return true
      }
      set({ ...START, sessionId: saved.sessionId, settings: saved.settings, currentRound: saved.currentRound, totalRounds: saved.totalRounds, phase: 'loading', resumed: true })
      // The server hands out the round that has no answer yet, the same one as often as it is asked, and its clock has not stopped.
      const { status, data } = await post('round', { sessionId: saved.sessionId })
      if (get().phase !== 'loading') return true
      if (status === null || status === 401 || status === 429 || status >= 500) {
        // Not a lost game, only a server that cannot answer now: the copy stays for the next try.
        set({ ...START, loadError: loadErrorFor(status) })
        return true
      }
      const panorama = data?.panorama as PanoramaInfo | undefined
      if (panorama?.roundNumber === saved.currentRound) {
        go({ ...saved, currentPanorama: withViewerUrl(panorama) })
        return true
      }
      // The guess got there before the page went away: its points come with the end of the game.
      const rounds = [...saved.rounds, lostRound(saved.currentRound, saved.currentPanorama?.imageUrl)]
      if (panorama?.roundNumber === saved.currentRound + 1) {
        go({ ...saved, rounds, currentRound: saved.currentRound + 1, currentPanorama: withViewerUrl(panorama), roundStartTime: Date.now(), endsAt: null })
        return true
      }
      if (status === 409 && saved.currentRound === saved.totalRounds) {
        go({ ...saved, rounds, phase: 'round-result' })
        return true
      }
      forgetGame('solo')
      set(START)
      return false
    },

    startClock: () => {
      const { settings, roundStartTime, endsAt, phase } = get()
      if (!settings.timePerRound || endsAt !== null || phase !== 'playing') return
      // The server scores a guess as zero once the limit plus its grace has passed since it handed the round out (app/api/game/guess). If
      // the photo took longer than the grace, the clock starts short rather than let the player aim at a deadline that is already gone.
      // One second of margin covers the guess request itself.
      const deadline = soloRoundDeadlineMs(settings.timePerRound)
      const cap = roundStartTime !== null && deadline !== null ? roundStartTime + deadline - 1000 : Infinity
      go({ endsAt: Math.min(Date.now() + settings.timePerRound * 1000, cap) })
    },

    submitGuess: async (guessedX, guessedY, guessedFloor, guessedBuilding = 'WF-1', skipped = false) => {
      const { sessionId, currentRound, roundStartTime, submitting, phase } = get()
      // One guess per round: a held Space bar, a double tap and the clock running out can all land in the same instant.
      if (!sessionId || submitting || phase !== 'playing') return true
      const timeTakenMs = roundStartTime ? Date.now() - roundStartTime : undefined
      set({ submitting: true })
      const { status, data } = await post('guess', { sessionId, roundNumber: currentRound, guessedX, guessedY, guessedFloor, guessedBuilding, timeTakenMs, skipped })
      // Another game was started while this one was being answered.
      if (get().sessionId !== sessionId) return true
      if (status === 401) {
        signedOut()
        return true
      }
      if (!data && status !== 409) {
        set({ submitting: false })
        return false
      }

      const imageUrl = get().currentPanorama?.imageUrl
      // 409: an earlier try did get there, only its answer was lost on the way.
      const result: RoundResult = !data ? lostRound(currentRound, imageUrl) : {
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
        // -1 draws no pin: a round the clock ended has no guess to show.
        guessedFloor: skipped ? -1 : guessedFloor,
        guessedBuilding,
        timedOut: data.timedOut === true,
        skipped,
        imageUrl,
      }
      // The panorama stays: the result shows the photo the player guessed. The next one is fetched by advanceRound.
      go({ rounds: [...get().rounds, result], totalScore: get().totalScore + result.score, phase: 'round-result', submitting: false })

      // While the player reads the result, fetch the next sphere sealed. This does not hand the round out, so its clock does not start
      // (see features/game/panoramaPreload.ts).
      if (currentRound < get().totalRounds) preloadSoloRound(sessionId, currentRound + 1, preferredPanoramaWidth())
      return true
    },

    advanceRound: async () => {
      const { sessionId, advancing, currentRound, totalRounds } = get()
      if (!sessionId || advancing || currentRound >= totalRounds) return true
      set({ advancing: true })
      // The next panorama is handed out only now, and the server starts that round's clock when it does (app/api/game/round/route.ts).
      const { status, data } = await post('round', { sessionId })
      // Stamped before the preload is unsealed: the server's clock is already running, and ours must not start any later.
      const handedOutAt = Date.now()
      if (get().sessionId !== sessionId) return true
      if (status === 401) {
        signedOut()
        return true
      }
      if (!data?.panorama) {
        // Stay on the result screen; the button can be pressed again.
        set({ advancing: false })
        return false
      }
      const next = withViewerUrl(data.panorama as PanoramaInfo)
      // The round is handed out, so the preload's key is available. If the sealed download is done (or nearly), the viewer gets it from memory.
      await claimSoloRound(sessionId, currentRound + 1, next.viewerUrl ?? next.imageUrl)
      if (get().sessionId !== sessionId) return true
      go({ currentRound: currentRound + 1, phase: 'playing', roundStartTime: handedOutAt, endsAt: null, currentPanorama: next, advancing: false })
      return true
    },

    finishGame: async () => {
      const { sessionId, advancing, phase } = get()
      if (!sessionId || advancing || phase !== 'round-result') return true
      set({ advancing: true })
      const { status, data } = await post('finish', { sessionId })
      if (get().sessionId !== sessionId) return true
      if (status === 401) {
        signedOut()
        return true
      }
      // 409: the game is counted already, only the answer to an earlier try got lost on the way. The result is ours, the prizes are on the account.
      if (!data && status !== 409) {
        set({ advancing: false })
        return false
      }
      const boost = (data?.boost ?? {}) as GameRewards['boost']
      const counted = (data?.rounds as Pick<RoundResult, 'roundNumber' | 'score' | 'distance' | 'wrongFloor'>[] | undefined) ?? []
      go({
        phase: 'finished',
        advancing: false,
        resumed: false,
        // The server's count is the one that was paid, and it knows the rounds whose answer we never got.
        totalScore: (data?.totalScore as number | undefined) ?? get().totalScore,
        rounds: get().rounds.map((r) => {
          const own = r.lost && counted.find((c) => c.roundNumber === r.roundNumber)
          return own ? { ...r, score: own.score, distance: own.distance, wrongFloor: own.wrongFloor, lost: false } : r
        }),
        rewards: data && {
          coins: data.coinsEarned as number,
          gems: (data.gemsEarned as number | undefined) ?? 0,
          xp: data.xpEarned as number,
          level: data.newLevel as number,
          levelsGained: data.levelsGained as number,
          boost,
          clan: (data.clan as GameRewards['clan'] | undefined) ?? null,
          pass: (data.pass as PassStep | undefined) ?? null,
        },
      })
      return true
    },

    park: () => {
      cancelSoloPreload()
      set(START)
    },

    reset: () => {
      get().park()
      forgetGame('solo')
    },
  }
})
