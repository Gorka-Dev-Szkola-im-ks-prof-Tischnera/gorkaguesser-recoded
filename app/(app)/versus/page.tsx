'use client'

import { useEffect, useRef, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useSearchParams, useRouter } from 'next/navigation'
import type { Building, Floor, PlanSpot } from '@/lib/constants'
import { hush, say } from '@/components/redesign/app/say'
import { type ModifierKey } from '@/lib/gameSettings'
import {
  getVersusSocket,
  leaveVersusRoom,
  syncVersusState,
  useVersusSession,
  whenVersusSettled,
  type VersusSocket,
} from '@/features/versus/versusSocket'
import type {
  Gamemode,
  MatchSummary,
  QuickMatchMode,
  RoundModeInfo,
  ServerToClientEvents,
  SettingsChange,
  SettingsSuggestion,
  SyncStatePayload,
} from '@/lib/versusTypes'
import { ROUND_GAP_MS, FINISH_GAP_MS } from '@/lib/versusTypes'
import { modeRules, sanitizeQuickMatchMode } from '@/lib/versusModes'
import { sfx } from '@/lib/redesign/sfx'
import { cancelVersusPreload, claimVersusRound, hasVersusPreload, preloadVersusRound } from '@/features/game/panoramaPreload'
import { preferredPanoramaWidth, viewerPanoramaUrl } from '@/features/game/panoramaVariant'
import { noteServerNow, serverNow, serverSecondsUntil } from '@/features/versus/serverClock'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'
import { ELO_START } from '@/lib/bots/elo'
import { closestBot } from '@/lib/bots/roster'
import { WaitScreen } from '@/features/versus/WaitScreen'
import { GamePodium } from '@/features/versus/GamePodium'
import { VersusBrowserScreen } from '@/features/versus/VersusBrowserScreen'
import { VersusLobbyScreen } from '@/features/versus/VersusLobbyScreen'
import { VersusRoundResultsScreen } from '@/features/versus/VersusRoundResultsScreen'
import { VersusPlayingScreen } from '@/features/versus/VersusPlayingScreen'
import { nameOf } from '@/features/versus/lobby/people'
import { changeOf, draftOf, inMode, type RoomFormValues } from '@/features/versus/lobby/roomForm'
import type {
  BotSettlement,
  ChatMsg,
  Phase,
  PlayerRoundResult,
  PodiumEntry,
  RoomInfo,
  RoomState,
} from '@/features/versus/versusTypes'

/*
 * /versus: the client half of the multiplayer protocol (server half: lib/socket.ts).
 *
 * The page is a small state machine on `phase`:
 *   browser       room list, create / join by code, quick match, bot picker
 *   quick-match   waiting in the queue (the server offers a bot after a while)
 *   lobby         in a room before the game: ready toggles, host settings, chat
 *   playing       panorama + floor-plan guess, round timer
 *   round-results everyone's guesses on the map, countdown to the next round
 *   finished      podium; "play again" returns the same room to the lobby
 * Each phase renders one screen component from features/versus/.
 *
 * Transitions are driven by server events (game_started -> playing,
 * round_results -> round-results, game_finished -> finished, kicked -> browser)
 * plus the callbacks of the emits made here (create_room / join_room ->
 * lobby).
 *
 * After a reload, a reconnect or the dock's "Wróć" the page does not guess:
 * it asks the server with `sync_state` and draws whatever the seat should be
 * showing (lobby, the live round with whether it has guessed, or the last
 * round's results). It used to start at the room browser and, on top of
 * that, throw the player out of the room 6 s into any disconnect, while the
 * server was still holding the seat for 45.
 *
 * The socket itself is a module singleton (features/versus/versusSocket.ts)
 * so it survives navigation; this page only binds its own handlers in the
 * effect below and removes exactly those on unmount. useVersusSession holds
 * the little state the floating VersusDock also needs (room, seat token).
 */

/** Ack timeout for the page's own emits. */
const ACK_TIMEOUT_MS = 8000
const NO_ANSWER = 'Serwer nie odpowiada. Spróbuj jeszcze raz.'

/** What went wrong, over whatever screen is up. One line at a time: the next attempt takes it away. */
const fail = (text: string) => say(text, { bad: true, ms: 7000, id: 'versus' })
const clearError = () => hush('versus')

/** `at` is on the server's clock (features/versus/serverClock.ts). */
function secondsUntil(at: number | null): number | null {
  return at === null ? null : serverSecondsUntil(at)
}

/** After a match: once at the podium, once more in case the awards were late. */
const HUD_RESYNC_LATE_MS = 4000

function systemLine(text: string): ChatMsg {
  return { username: 'System', text, timestamp: Date.now(), isSystem: true }
}

/** How somebody in the room wants to be called. The server's events name the account. */
function seatName(username: string): string {
  const seat = useVersusSession.getState().room?.players.find((p) => p.username === username)
  return seat ? nameOf(seat) : username
}

// -- Main Component ------------------------------------------------------------

export default function VersusPage() {
  const { data: session, status: sessionStatus } = useSession()
  const router = useRouter()
  const searchParams = useSearchParams()
  const socketRef = useRef<VersusSocket | null>(null)
  /**
   * The `?join=`/`?quick=` request this page already acted on, until the URL
   * drops it again. A one-shot flag used to stay set for the page's life, and
   * Next does not remount a page for a search-param change, so a second
   * invite or duel start while already on /versus only changed the URL.
   */
  const handledAutoRef = useRef<string | null>(null)
  const mountedRef = useRef(false)
  /** Set by the socket effect: ask the server what to show, and show it. */
  const resyncRef = useRef<(() => void) | null>(null)
  /** The HUD's numbers, re-read after a match (the socket effect reads the ref). */
  const appState = useAppStateOptional()
  const appStateRef = useRef(appState)
  useEffect(() => { appStateRef.current = appState }, [appState])
  const hudResyncRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (hudResyncRef.current) clearTimeout(hudResyncRef.current) }, [])

  // `?quick=1` paints the waiting panel straight away instead of flashing the
  // room browser while the socket comes up.
  const [phase, setPhase] = useState<Phase>(() => (searchParams.get('quick') === '1' ? 'quick-match' : 'browser'))
  const [room, setRoom] = useState<RoomState | null>(null)
  const [roomCode, setRoomCode] = useState('')
  const [currentPanorama, setCurrentPanorama] = useState<{ imageUrl: string; initialYaw: number } | null>(null)
  const [roundNumber, setRoundNumber] = useState(1)
  /** The round cap, or null in an elimination match that runs to the last player. */
  const [totalRounds, setTotalRounds] = useState<number | null>(5)
  const [gamemode, setGamemode] = useState<string>('standard')
  const [restriction, setRestriction] = useState<string>('none')
  const [timePerRound, setTimePerRound] = useState(0)
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const roundEndsAtRef = useRef<number | null>(null)
  const [nextRoundIn, setNextRoundIn] = useState<number | null>(null)
  const nextAtRef = useRef<number | null>(null)
  const [roundResults, setRoundResults] = useState<PlayerRoundResult[]>([])
  const [roundPanorama, setRoundPanorama] = useState<PlanSpot | null>(null)
  const [roundThreshold, setRoundThreshold] = useState<number | null>(null)
  /** The last round in the mode's terms (HP lost, who went out, team scores). */
  const [roundMode, setRoundMode] = useState<RoundModeInfo | null>(null)
  const [finalResults, setFinalResults] = useState<PodiumEntry[]>([])
  /** The match in the mode's terms, sent with the podium (classes, co-op). */
  const [finalSummary, setFinalSummary] = useState<MatchSummary | null>(null)
  /** The podium on screen (`finishId` of game_finished / sync_state), and the
   *  one the player closed with "Zagraj jeszcze raz", so a later sync does
   *  not put a closed podium back. */
  const finishIdRef = useRef<string | null>(null)
  const closedFinishRef = useRef<string | null>(null)
  const [chat, setChat] = useState<ChatMsg[]>([])
  const [showMap, setShowMap] = useState(false)
  const [hasOpenedMap, setHasOpenedMap] = useState(false)
  const [showChat, setShowChat] = useState(false)
  const [hasGuessed, setHasGuessed] = useState(false)
  const [creatingRoom, setCreatingRoom] = useState(false)
  /** The public rooms; null until the first answer. */
  const [availableRooms, setAvailableRooms] = useState<RoomInfo[] | null>(null)
  const [loadingRooms, setLoadingRooms] = useState(false)
  const [localMutes, setLocalMutes] = useState<Set<string>>(new Set())
  const [quickMatchQueueCount, setQuickMatchQueueCount] = useState(1)
  /** Which quick-match queue this tab is in: Klasyk or Blitz. */
  const [quickMode, setQuickMode] = useState<QuickMatchMode>(() => sanitizeQuickMatchMode(searchParams.get('mode')))

  /* ── Bots ────────────────────────────────────────────────────────────────
     A bot match is an ordinary room with one synthetic seat, so the lobby, the
     round loop and the podium all work unchanged. `botOffer` is the bot on the
     quick-match card: the server's, or one asked for. */
  const [botOffer, setBotOffer] = useState<string | null>(null)
  const [botBusy, setBotBusy] = useState(false)
  const [activeBotKey, setActiveBotKey] = useState<string | null>(null)
  const [botTaunt, setBotTaunt] = useState<{ botKey: string; text: string } | null>(null)
  const [botSettlement, setBotSettlement] = useState<BotSettlement | null>(null)
  const [playerElo, setPlayerElo] = useState<number | null>(null)
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false)
  const [lobbyCountdownEndsAt, setLobbyCountdownEndsAt] = useState<number | null>(null)
  const [activeModifiers, setActiveModifiers] = useState<ModifierKey[]>([])
  const [isMutedByHost, setIsMutedByHost] = useState(false)
  const [settingsSuggestion, setSettingsSuggestion] = useState<SettingsSuggestion | null>(null)
  const [socketDisconnected, setSocketDisconnected] = useState(false)
  const phaseRef = useRef<Phase>(phase)
  /** The queue this tab waits in, for the socket handlers. */
  const quickModeRef = useRef<QuickMatchMode>(quickMode)
  /** The last shot of the round on screen. The connection can be dead for a while before the browser notices, and then it never arrived. */
  const shotRef = useRef<{ guessedX: number; guessedY: number; guessedFloor: Floor; guessedBuilding: Building } | null>(null)

  /** A stored seat is being reclaimed: show "Wracam do pokoju…", not the browser. */
  const restoring = useVersusSession((s) => s.restoring)

  const guestParam = searchParams.get('guest')
  const username = session?.user?.name ?? guestParam ?? 'Gracz'
  const isAdmin = session?.user?.isAdmin
  const isModerator = session?.user?.isModerator
  // The room's own setting, nothing else: a leftover `gamemode` from the last
  // match used to keep HP bars on screen in the next room.
  const roomMode: Gamemode = modeRules(room?.settings?.gamemode).key
  const showHp = modeRules(roomMode).hp

  // Guests may browse the Versus lobby; account-only actions prompt login.
  function requireAccount(): boolean {
    if (sessionStatus === 'authenticated' || guestParam) return true
    router.push('/login?callbackUrl=/versus')
    return false
  }

  // Keep phaseRef in sync so socket handlers can read the current phase without a stale closure
  useEffect(() => { phaseRef.current = phase }, [phase])
  useEffect(() => { quickModeRef.current = quickMode }, [quickMode])
  // The round on screen, for `applySync` to tell "same round" from "new round".
  const roundNumberRef = useRef(roundNumber)
  useEffect(() => { roundNumberRef.current = roundNumber }, [roundNumber])

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  /* The rating on the quick-match card, which is also what the odds against
     each bot are counted from. Read again on the way out of a room: a bot
     match may have moved it. */
  const choosing = phase === 'browser' || phase === 'quick-match'
  useEffect(() => {
    if (sessionStatus !== 'authenticated' || !choosing) return
    let cancelled = false
    fetch('/api/profile')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled && typeof d?.botElo === 'number') setPlayerElo(d.botElo) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [sessionStatus, choosing])

  // Prevent browser navigation during active game
  useEffect(() => {
    if (phase !== 'playing' && phase !== 'lobby') return
    function handler(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [phase])

  // Round clock. Seeded by the event that starts the round; this only ticks it.
  useEffect(() => {
    if (phase !== 'playing' || timePerRound <= 0) return
    const id = setInterval(() => setTimeLeft(secondsUntil(roundEndsAtRef.current)), 500)
    return () => clearInterval(id)
  }, [phase, timePerRound])

  // Next-round countdown, counted down to the moment the server named in
  // `round_results` (nextInMs) or `sync_state` (nextAt). It used to be a flat
  // number started on the client, which read 00:04 when the round began.
  useEffect(() => {
    if (phase !== 'round-results') return
    const id = setInterval(() => setNextRoundIn(secondsUntil(nextAtRef.current)), 500)
    return () => clearInterval(id)
  }, [phase])

  /* Auto-join from `?join=CODE` (the /versus/CODE invite link, an accepted
     invite or duel, a notification) and auto-queue from `?quick=1` (the
     quick match on the other screens, /queue). The param
     is stripped first, so a reload does not replay the join on top of the
     seat the automatic rejoin just restored. And the emit waits until that
     rejoin has been answered, or the two would race.

     The page stays mounted across these (search params do not remount it),
     so each new request is told apart by its value, and the marker clears
     once the strip lands: the same code pushed again later joins again. */
  useEffect(() => {
    if (sessionStatus === 'loading') return
    const joinCode = searchParams.get('join')
    const quick = searchParams.get('quick') === '1'
    if (!joinCode && !quick) {
      handledAutoRef.current = null
      return
    }
    const key = joinCode ? `join:${joinCode.toUpperCase()}` : `quick:${searchParams.get('mode') ?? ''}`
    if (handledAutoRef.current === key) return
    handledAutoRef.current = key
    router.replace(guestParam ? `/versus?guest=${encodeURIComponent(guestParam)}` : '/versus', { scroll: false })
    void whenVersusSettled().then(() => {
      if (!mountedRef.current) return
      if (joinCode) {
        const code = joinCode.toUpperCase()
        // Mid-match, a link to another room would give this seat up.
        const busy = phaseRef.current === 'playing' || phaseRef.current === 'round-results'
        if (busy && useVersusSession.getState().roomCode !== code) {
          fail('Najpierw dokończ mecz, potem dołącz do innego pokoju.')
          return
        }
        joinRoom(code)
      } else if (sessionStatus === 'authenticated') {
        if (useVersusSession.getState().inRoom) setPhase('browser')
        else handleQuickMatch(sanitizeQuickMatchMode(searchParams.get('mode')))
      } else {
        setPhase('browser')
      }
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps -- joinRoom and handleQuickMatch are new on every render, and only the URL asks for a join
  }, [searchParams, sessionStatus])

  // Socket setup
  useEffect(() => {
    const socket = getVersusSocket()
    socketRef.current = socket

    /* Handlers are bound by reference so the cleanup can remove exactly these
       and leave the singleton's permanent ones (seat token, room state, kick)
       in place: `socket.off(event)` with no handler would strip those too,
       and the dock would go blind the moment you left this page. */
    type Bound = [string, (...args: never[]) => void]
    const bound: Bound[] = []
    /* Generic over the server event map so each handler still gets its real
       payload type from the shared contract in lib/versusTypes.ts. */
    const on = <E extends keyof ServerToClientEvents>(event: E, fn: ServerToClientEvents[E]) => {
      socket.on(event, fn as never)
      bound.push([event as string, fn as unknown as Bound[1]])
    }
    /* `connect` and `disconnect` are socket.io's own, not ours. */
    const onReserved = (event: 'connect' | 'disconnect', fn: (...args: never[]) => void) => {
      socket.on(event as never, fn as never)
      bound.push([event, fn])
    }

    function applyRoom(r: RoomState) {
      setRoom(r)
      setRoomCode(r.code)
      setTotalRounds(r.totalRounds)
      if (r.status === 'lobby') {
        // A countdown already on screen keeps its local end time; the
        // server's own clock can be a second or two off this one.
        setLobbyCountdownEndsAt((prev) => (r.countdownEndsAt === undefined ? null : prev ?? r.countdownEndsAt ?? null))
      }
    }

    function enterRound(data: Parameters<ServerToClientEvents['game_started']>[0], guessed: boolean) {
      noteServerNow(data.serverNow)
      shotRef.current = null
      const ends = data.timePerRound > 0 && data.roundEndsAt > 0 ? data.roundEndsAt : null
      roundEndsAtRef.current = ends
      setTimeLeft(data.timePerRound > 0 ? secondsUntil(ends) : null)
      setCurrentPanorama({ ...data.panorama, initialYaw: data.initialYaw })
      setRoundNumber(data.roundNumber)
      setTotalRounds(data.totalRounds)
      setGamemode(data.gamemode)
      setRestriction(data.restriction ?? 'none')
      setTimePerRound(data.timePerRound)
      setActiveModifiers(data.modifiers ?? [])
      setHasGuessed(guessed)
      setLobbyCountdownEndsAt(null)
      setPhase('playing')
    }

    function showResults(
      results: PlayerRoundResult[],
      panorama: PlanSpot,
      nextAt: number,
      threshold: number | null,
      mode: RoundModeInfo | null,
    ) {
      nextAtRef.current = nextAt
      setNextRoundIn(secondsUntil(nextAt))
      setRoundResults(results)
      setRoundPanorama(panorama)
      setRoundThreshold(threshold)
      setRoundMode(mode)
      setShowMap(false)
      setPhase('round-results')
      // Sync HP and eliminated status back into room.players so the live leaderboard stays accurate
      setRoom((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          players: prev.players.map((p) => {
            const r = results.find((x) => x.username === p.username)
            return r ? { ...p, score: r.totalScore, hp: r.hp, eliminated: r.eliminated, eliminatedAtRound: r.eliminatedAtRound ?? null } : p
          }),
        }
      })
    }

    /** Draw whatever `sync_state` says this seat should be looking at. */
    function applySync(state: SyncStatePayload | null | undefined) {
      if (state === undefined) return // no answer; the next reconnect asks again
      if (state === null) {
        // The server holds no seat for this socket. Only act if we thought it did.
        const p = phaseRef.current
        if (p === 'lobby' || p === 'playing' || p === 'round-results') {
          useVersusSession.getState().clear()
          setPhase('browser')
          setRoom(null)
          setRoomCode('')
          fail('Nie jesteś już w tym pokoju.')
        }
        return
      }
      noteServerNow(state.serverNow)
      applyRoom(state.room)
      if (state.room.status === 'playing' && state.round) {
        const sameRound = phaseRef.current === 'playing' && state.round.roundNumber === roundNumberRef.current
        if (sameRound) {
          // Same round still on screen: keep the map and chat where they are.
          setHasGuessed((g) => g || state.round!.hasGuessed)
          // Shot into a dead connection: once more. The server takes one guess per round, so a second copy changes nothing.
          if (!state.round.hasGuessed && shotRef.current) socket.emit('submit_guess', shotRef.current)
          roundEndsAtRef.current = state.round.timePerRound > 0 && state.round.roundEndsAt > 0 ? state.round.roundEndsAt : null
        } else {
          enterRound(state.round, state.round.hasGuessed)
          setShowMap(false)
          setShowChat(false)
        }
        return
      }
      // Right after a match this seat played: its podium, unless the player
      // already closed it. A reload in the finish gap or on the podium used to
      // land on the bare lobby instead. Before the results branch: the room
      // reads 'results' for a moment after game_finished.
      const fin = state.finished
      if (fin && fin.id !== closedFinishRef.current) {
        if (finishIdRef.current !== fin.id) {
          cancelVersusPreload()
          finishIdRef.current = fin.id
          setFinalResults(fin.results)
          setFinalSummary(fin.summary)
        }
        setPhase('finished')
        return
      }
      if (state.room.status === 'results' && state.results) {
        setRoundNumber(state.results.roundNumber)
        showResults(state.results.results, state.results.panorama, state.results.nextAt, state.results.hpThreshold ?? null, state.results.mode ?? null)
        if (state.results.preload) preloadVersusRound(state.results.preload.ticket, state.results.preload.round, preferredPanoramaWidth())
        return
      }
      // Lobby. A podium on screen stays there: the room is already back in its
      // lobby by the time anyone reads it.
      setPhase((p) => (p === 'finished' ? p : 'lobby'))
    }

    const resync = () => { void syncVersusState().then((s) => { if (mountedRef.current) applySync(s) }) }
    resyncRef.current = resync

    on('room_updated', (r) => {
      // Only the room we hold a seat in. The socket can sit in an old room's
      // channel for a tick after leaving it.
      const seat = useVersusSession.getState().roomCode
      if (!seat || r.code !== seat) return
      applyRoom(r)
      // A match that ended without a podium (the panoramas failed to load, or
      // it was abandoned) drops back to the lobby instead of freezing.
      // A functional update, not phaseRef: the room returns to its lobby a
      // few ms after `game_finished`, before the effect that syncs phaseRef
      // has run, so the ref still read 'round-results' and the podium was
      // replaced by the lobby before anyone saw it.
      if (r.status === 'lobby') {
        setPhase((p) => (p === 'playing' || p === 'round-results' ? 'lobby' : p))
      }
    })

    // Bumped on every game_started, so a claim that resolves after a newer
    // round (or after leaving) does not draw a stale one.
    let roundGeneration = 0
    on('game_started', (data) => {
      const generation = ++roundGeneration
      const begin = () => {
        enterRound(data, false)
        setShowMap(false)
        setShowChat(false)
      }
      // The image was downloaded sealed during the results; the key comes
      // only now, with the clock. Unsealing it into the viewer's cache takes
      // a moment, capped (CLAIM_BUDGET_MS) so a stalled download never eats
      // the round: past the cap the viewer fetches the image itself.
      if (data.preloadKey && hasVersusPreload(data.roundNumber)) {
        void claimVersusRound(data.roundNumber, data.preloadKey, viewerPanoramaUrl(data.panorama.imageUrl)).then(() => {
          // Still this round, still here, still seated.
          if (generation === roundGeneration && mountedRef.current && useVersusSession.getState().inRoom) begin()
        })
      } else {
        cancelVersusPreload()
        begin()
      }
    })

    on('round_timer_updated', ({ endsAt, serverNow: stamp }) => {
      noteServerNow(stamp)
      roundEndsAtRef.current = endsAt
      setTimeLeft(secondsUntil(endsAt))
    })

    on('round_results', ({ results, panorama, nextInMs, final, hpThreshold, mode, preload }) => {
      const gap = nextInMs ?? (final ? FINISH_GAP_MS : ROUND_GAP_MS)
      showResults(results, panorama, serverNow() + gap, hpThreshold ?? null, mode ?? null)
      // The next round's sphere, sealed, while everyone reads these results.
      if (preload) preloadVersusRound(preload.ticket, preload.round, preferredPanoramaWidth())
    })

    on('game_finished', (results, summary, finishId) => {
      cancelVersusPreload()
      // The HUD's coins, gems, XP and level: the awards are written before
      // this event in all but a slow case, so read them now and once more.
      void appStateRef.current?.sync()
      if (hudResyncRef.current) clearTimeout(hudResyncRef.current)
      hudResyncRef.current = setTimeout(() => { void appStateRef.current?.sync() }, HUD_RESYNC_LATE_MS)
      finishIdRef.current = finishId ?? null
      setFinalResults(results)
      setFinalSummary(summary ?? null)
      setPhase('finished')
    })

    on('chat_message', (msg) => setChat((c) => [...c.slice(-99), msg]))

    on('chat_rejected', ({ reason, until }) => {
      const text = reason === 'muted'
        ? until
          ? `Masz blokadę czatu do ${new Date(until).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.`
          : 'Masz blokadę czatu.'
        : 'Za szybko. Odczekaj chwilę przed kolejną wiadomością.'
      setChat((c) => [...c.slice(-99), systemLine(text)])
    })

    on('error', (msg) => {
      fail(msg)
      // Refused on the way into the queue, or put back into it with nothing to
      // play: the card must not go on looking for somebody.
      if (phaseRef.current === 'quick-match') {
        socket.emit('quickMatch:cancel')
        setPhase('browser')
      }
    })

    on('kicked', () => {
      setPhase('browser')
      setRoom(null)
      setRoomCode('')
      fail('Host wyrzucił Cię z pokoju')
    })

    on('player_muted', (u) => {
      setChat((c) => [...c, systemLine(`Host wyciszył: ${seatName(u)}`)])
    })

    on('player_eliminated', (u) => {
      setChat((c) => [...c, systemLine(`${seatName(u)} odpada z gry!`)])
    })

    on('you_were_muted', () => {
      setIsMutedByHost(true)
      say('Host Cię wyciszył. Twoich wiadomości nikt w tym pokoju już nie zobaczy.', { bad: true })
    })
    on('settings_suggestion', (data) => setSettingsSuggestion(data))
    on('lobby_countdown', ({ endsAt, durationMs }) => {
      // Counted on this clock when the length is known, so a phone a few
      // seconds off the server still shows the whole countdown.
      setLobbyCountdownEndsAt(durationMs ? Date.now() + durationMs : endsAt)
    })
    on('lobby_countdown_cancelled', () => setLobbyCountdownEndsAt(null))

    on('seat_reclaimed', () => resync())

    on('server_restarting', () => {
      // The queue is emptied on the server; the waiting panel goes with it.
      if (phaseRef.current === 'quick-match') setPhase('browser')
    })

    on('quickMatch:queueCount', (count) => setQuickMatchQueueCount(count))
    on('quickMatch:found', ({ roomCode: code }) => {
      // The server's bot offer leaves you in the queue, so a person may still
      // turn up while it is on the card. A live opponent wins.
      setBotOffer(null)
      setRoomCode(code)
      setChat([])
      setPhase('lobby')
      sfx.play('match')
    })

    // Nobody turned up: a bot steps in, and the place in the queue is kept.
    on('quickMatch:noOpponent', ({ suggestedBotKey }) => {
      if (phaseRef.current === 'quick-match') setBotOffer(suggestedBotKey)
    })

    on('bot_match:started', ({ roomCode: code, botKey }) => {
      setBotOffer(null)
      setBotBusy(false)
      setActiveBotKey(botKey)
      setBotTaunt(null)
      setRoomCode(code)
      setChat([])
      setPhase('lobby')
      setLobbyCountdownEndsAt(null)
    })

    on('bot_taunt', ({ botKey, text }) => setBotTaunt({ botKey, text }))

    on('bot_match:settled', (data) => {
      setBotSettlement(data)
      setPlayerElo(data.eloAfter)
    })

    /* A drop no longer costs the seat. The server holds it for 45 s (3 min
       for a player alone in a lobby) and the socket reclaims it on its own
       when it is back; the overlay only offers a way out. */
    let dropped = false
    onReserved('disconnect', (reason: string) => {
      if (reason === 'io client disconnect') return
      dropped = true
      setSocketDisconnected(true)
    })

    onReserved('connect', () => {
      setSocketDisconnected(false)
      // A drop takes a player out of the queue at once, so whoever is still waiting gets back in line.
      if (dropped && phaseRef.current === 'quick-match') {
        setBotOffer(null)
        socket.emit('quickMatch:join', { mode: quickModeRef.current })
      }
      dropped = false
    })

    /* The seat went away under us: the rejoin was refused, the account
       opened the room somewhere else, or the session expired. */
    const unsubscribe = useVersusSession.subscribe((s, prev) => {
      if (!s.seatLostReason || s.seatLostReason === prev.seatLostReason) return
      const reason = s.seatLostReason
      useVersusSession.getState().consumeSeatLost()
      const p = phaseRef.current
      if (p === 'lobby' || p === 'playing' || p === 'round-results' || p === 'finished') {
        setPhase('browser')
        setRoom(null)
        setRoomCode('')
        setChat([])
      }
      fail(reason)
    })

    // Back on the page with a seat that is already live (the dock's "Wróć",
    // or plain navigation): ask where we are.
    const st = useVersusSession.getState()
    if (st.connected && st.roomCode && !st.restoring) resync()
    if (st.seatLostReason) {
      const reason = st.seatLostReason
      st.consumeSeatLost()
      void Promise.resolve().then(() => { if (mountedRef.current) fail(reason) })
    }

    return () => {
      unsubscribe()
      resyncRef.current = null
      cancelVersusPreload()
      for (const [event, fn] of bound) socket.off(event as never, fn as never)
    }
  }, [])

  // Auto-refresh room list
  useEffect(() => {
    if (phase !== 'browser') return
    void fetchRooms()
    const interval = setInterval(fetchRooms, 5000)
    return () => clearInterval(interval)
  }, [phase])

  async function fetchRooms() {
    setLoadingRooms(true)
    try {
      const res = await fetch('/api/versus/rooms')
      if (res.ok) setAvailableRooms(await res.json())
    } catch {}
    setLoadingRooms(false)
  }

  function resetRoomView() {
    setChat([])
    setIsMutedByHost(false)
    setSettingsSuggestion(null)
    setLobbyCountdownEndsAt(null)
    setActiveBotKey(null)
    setBotSettlement(null)
    setFinalResults([])
    setFinalSummary(null)
    setRoundMode(null)
  }

  function createRoom(values: RoomFormValues) {
    if (!requireAccount() || creatingRoom) return
    clearError()
    setCreatingRoom(true)
    void whenVersusSettled().then(() => {
      const socket = socketRef.current ?? getVersusSocket()
      socket.timeout(ACK_TIMEOUT_MS).emit('create_room', {
        name: values.name,
        maxPlayers: values.maxPlayers,
        isPrivate: values.isPrivate,
        gamemode: values.gamemode,
        restriction: values.restriction,
        rounds: values.rounds,
        timePerRound: values.timePerRound,
        modifiers: values.modifiers,
        guessStress: values.guessStress,
        guessStressPercent: values.guessStressPercent,
        startHp: values.startHp,
        coopLevel: values.coopLevel,
        powerUps: values.powerUps,
      }, (err, code, message) => {
        if (!mountedRef.current) return
        setCreatingRoom(false)
        if (err) { fail(NO_ANSWER); return }
        if (!code) { fail(message ?? 'Nie udało się stworzyć pokoju'); return }
        resetRoomView()
        setRoomCode(code)
        setPhase('lobby')
      })
    })
  }

  function joinRoom(code: string) {
    if (!requireAccount()) return
    clearError()
    const socket = socketRef.current ?? getVersusSocket()
    socket.timeout(ACK_TIMEOUT_MS).emit('join_room', { roomCode: code }, (err, ok, message) => {
      if (!mountedRef.current) return
      if (err) { fail(NO_ANSWER); return }
      if (!ok) { fail(message ?? 'Nie udało się dołączyć'); return }
      if (useVersusSession.getState().roomCode !== code || phaseRef.current === 'browser') resetRoomView()
      setRoomCode(code)
      setPhase('lobby')
      // The seat may be one this account already held, mid-match: draw
      // whatever the room is actually doing.
      resyncRef.current?.()
    })
  }

  function handleReady(ready: boolean) {
    socketRef.current?.emit('set_ready', ready)
  }

  function handleGuess(x: number, y: number, floor: Floor, building: Building) {
    shotRef.current = { guessedX: x, guessedY: y, guessedFloor: floor, guessedBuilding: building }
    socketRef.current?.emit('submit_guess', shotRef.current)
    setHasGuessed(true)
  }

  function openMap() {
    setShowMap(true)
    if (!hasOpenedMap) setHasOpenedMap(true)
  }

  function sendChat(text: string) {
    socketRef.current?.emit('send_chat', text)
  }

  function leaveRoom() {
    // Goes through the module so the seat is released AND the dock stops
    // claiming we are still in a room.
    leaveVersusRoom()
    setPhase('browser')
    setRoom(null)
    setRoomCode('')
    setShowLeaveConfirm(false)
    setSocketDisconnected(false)
    resetRoomView()
  }

  /** Out of the lobby by hand. Where people stay behind, the room is still there to go back to, but the host's role is not: it goes to somebody else for good. */
  function handleLeaveLobby() {
    const wasHost = room?.hostUsername === username
    const back = room?.kind === 'custom' && room.players.some((p) => !p.isBot && !p.disconnected && p.username !== username) ? room.code : null
    leaveRoom()
    if (back) say(wasHost ? 'Wyszedłeś z pokoju, hostem jest teraz ktoś inny' : 'Wyszedłeś z pokoju', { undo: () => joinRoom(back) })
  }

  function handleKickPlayer(targetUsername: string) {
    socketRef.current?.emit('kick_player', targetUsername)
  }

  function handleMutePlayer(targetUsername: string) {
    socketRef.current?.emit('mute_player', targetUsername)
  }

  function handleLocalMutePlayer(targetUsername: string) {
    setLocalMutes((mutes) => {
      const next = new Set(mutes)
      if (next.has(targetUsername)) next.delete(targetUsername)
      else next.add(targetUsername)
      return next
    })
  }

  /** Staff only. The room knows accounts by name and the API by number, so the number is asked for first. */
  async function handleBanPlayer(targetUsername: string, reason: string): Promise<boolean> {
    try {
      const profile = await fetch(`/api/users/${encodeURIComponent(targetUsername)}`)
      const { id } = (await profile.json()) as { id?: number }
      const res = profile.ok && id ? await fetch(`/api/moderate/users/${id}/ban`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      }) : null
      if (res?.ok) {
        say(`Konto zablokowane: ${seatName(targetUsername)}`)
        return true
      }
      const answer = (await res?.json().catch(() => null)) as { error?: string } | null
      fail(answer?.error ?? 'Nie udało się zablokować konta')
    } catch {
      fail('Nie udało się zablokować konta')
    }
    return false
  }

  /** The host's: only the fields that change go out, a missing one means "keep". */
  function changeSettings(change: SettingsChange) {
    socketRef.current?.emit('change_settings', change)
  }

  function handleSuggest(wish: SettingsChange) {
    socketRef.current?.emit('suggest_settings', wish)
    say('Propozycja wysłana do hosta', { sound: 'sent' })
  }

  function handleAcceptSuggestion() {
    if (!settingsSuggestion || !room) return
    const { fromUsername, settings: wish } = settingsSuggestion
    const was = draftOf(room.settings)
    // Another mode brings its seats and its clock along, as it does when the host picks it.
    const change = changeOf(was, { ...(wish.gamemode && wish.gamemode !== was.gamemode ? inMode(was, wish.gamemode) : was), ...wish })
    setSettingsSuggestion(null)
    if (Object.keys(change).length === 0) return
    changeSettings(change)
    const before = Object.fromEntries(Object.keys(change).map((key) => [key, was[key as keyof typeof was]])) as SettingsChange
    say(`Przyjęto propozycję od ${seatName(fromUsername)}`, { undo: () => changeSettings(before), sound: 'on' })
  }

  function handleRejectSuggestion() {
    const rejected = settingsSuggestion
    setSettingsSuggestion(null)
    say('Propozycja odrzucona', { undo: () => setSettingsSuggestion(rejected), sound: 'close' })
  }

  /** Join a quick-match queue. Klasyk and Blitz queue apart; joining the
      other one while waiting moves this tab across. */
  function handleQuickMatch(mode: QuickMatchMode = 'standard') {
    if (!requireAccount()) return
    clearError()
    setQuickMode(mode)
    setBotOffer(null)
    setPhase('quick-match')
    setQuickMatchQueueCount(1)
    void whenVersusSettled().then(() => {
      if (phaseRef.current !== 'quick-match') return
      socketRef.current?.emit('quickMatch:join', { mode })
    })
  }

  /** `class_teams` lobby: play for this class. The server answers with a
      reason when the class is fixed by the account or not a class at all. */
  function handleSetTeam(team: string) {
    const socket = socketRef.current ?? getVersusSocket()
    clearError()
    socket.timeout(ACK_TIMEOUT_MS).emit('set_team', team, (err, ok, message) => {
      if (!mountedRef.current) return
      if (err) { fail(NO_ANSWER); return }
      if (!ok) fail(message ?? 'Nie udało się zmienić klasy')
    })
  }

  function handleCancelQuickMatch() {
    socketRef.current?.emit('quickMatch:cancel')
    setBotOffer(null)
    setPhase('browser')
  }

  /** "Nie czekam, dawaj bota": out of the queue first, so nobody is pulled
      into a live lobby while they look at the offer. */
  function handleAskForBot() {
    handleCancelQuickMatch()
    setBotOffer(closestBot(playerElo ?? ELO_START).key)
  }

  /** The server offers once per wait, so after "Nie czekam" this is a new place in the queue. */
  function handleKeepWaiting() {
    if (phaseRef.current === 'quick-match') setBotOffer(null)
    else handleQuickMatch(quickMode)
  }

  /** `gamemode`: Klasyk or Pojedynek, the two modes a bot plays. */
  function handlePickBot(botKey: string, gamemode: Gamemode = 'standard') {
    if (!requireAccount()) return
    setBotBusy(true)
    const socket = socketRef.current ?? getVersusSocket()
    socket.timeout(ACK_TIMEOUT_MS).emit('bot_match:start', { botKey, gamemode }, (err, ok, codeOrError) => {
      if (!mountedRef.current) return
      setBotBusy(false)
      if (err || !ok) {
        fail(err ? NO_ANSWER : codeOrError ?? 'Nie udało się zacząć gry z botem')
        return
      }
      // `bot_match:started` does the phase change; this callback only reports
      // failures, so a dropped event cannot leave the button spinning forever.
    })
  }

  // ── Auth guard ───────────────────────────────────────────────────────────────

  if (sessionStatus === 'loading') return <WaitScreen text="Wczytuję arenę…" />

  // ── Reclaiming a seat after a reload ─────────────────────────────────────────

  if (restoring && phase === 'browser') return <WaitScreen text="Wracam do pokoju…" out={{ text: 'Nie wracaj, pokaż pokoje', go: leaveRoom }} />

  // ── Browser ──────────────────────────────────────────────────────────────────
  if (choosing) return (
    <VersusBrowserScreen
      quick={{
        mode: quickMode,
        waiting: phase === 'quick-match',
        inQueue: quickMatchQueueCount,
        offer: botOffer,
        botBusy,
        pick: setQuickMode,
        search: handleQuickMatch,
        cancel: handleCancelQuickMatch,
        askForBot: handleAskForBot,
        playBot: handlePickBot,
        keepWaiting: handleKeepWaiting,
      }}
      elo={playerElo}
      rooms={availableRooms}
      loadingRooms={loadingRooms}
      onRefresh={fetchRooms}
      onJoin={joinRoom}
      creating={creatingRoom}
      onCreate={createRoom}
      onBot={handlePickBot}
    />
  )

  // ── Lobby ──────────────────────────────────────────────────────────────────

  if (phase === 'lobby') return (
    <VersusLobbyScreen
      room={room}
      username={username}
      isStaff={Boolean(isAdmin || isModerator)}
      offline={socketDisconnected}
      chat={chat}
      chatOpen={showChat}
      setChatOpen={setShowChat}
      localMutes={localMutes}
      mutedByHost={isMutedByHost}
      suggestion={settingsSuggestion}
      countdownEndsAt={lobbyCountdownEndsAt}
      elo={playerElo}
      botBusy={botBusy}
      onReady={handleReady}
      onLeave={handleLeaveLobby}
      onKick={handleKickPlayer}
      onMute={handleMutePlayer}
      onLocalMute={handleLocalMutePlayer}
      onBan={handleBanPlayer}
      onChange={changeSettings}
      onSuggest={handleSuggest}
      onAccept={handleAcceptSuggestion}
      onReject={handleRejectSuggestion}
      onChat={sendChat}
      onTeam={handleSetTeam}
      onBot={handlePickBot}
      onSearchAgain={() => { leaveRoom(); handleQuickMatch(sanitizeQuickMatchMode(roomMode)) }}
    />
  )

  // ── Finished ───────────────────────────────────────────────────────────────

  if (phase === 'finished') return (
    <GamePodium
      results={finalResults}
      username={username}
      gameId={roomCode}
      onPlayAgain={() => {
        closedFinishRef.current = finishIdRef.current
        setPhase('lobby'); setFinalResults([]); setFinalSummary(null); setRoundMode(null); setBotSettlement(null)
      }}
      onLeave={leaveRoom}
      botSettlement={botSettlement}
      showHp={showHp}
      gamemode={finalSummary?.gamemode ?? roomMode}
      summary={finalSummary}
    />
  )

  // ── Round Results ──────────────────────────────────────────────────────────

  if (phase === 'round-results') {
    return (
      <VersusRoundResultsScreen
        username={username}
        socketDisconnected={socketDisconnected}
        onGiveUp={leaveRoom}
        roundNumber={roundNumber}
        totalRounds={totalRounds}
        startHp={room?.settings?.startHp}
        hpThreshold={roundThreshold}
        roundPanorama={roundPanorama}
        roundResults={roundResults}
        nextRoundIn={nextRoundIn}
        showHp={showHp}
        gamemode={roundMode?.gamemode ?? roomMode}
        mode={roundMode}
      />
    )
  }

  // ── Playing ────────────────────────────────────────────────────────────────

  return (
    <VersusPlayingScreen
      room={room}
      username={username}
      currentPanorama={currentPanorama}
      activeModifiers={activeModifiers}
      restriction={restriction}
      activeBotKey={activeBotKey}
      botTaunt={botTaunt}
      socketDisconnected={socketDisconnected}
      onGiveUp={leaveRoom}
      showLeaveConfirm={showLeaveConfirm}
      setShowLeaveConfirm={setShowLeaveConfirm}
      leaveRoom={leaveRoom}
      roundNumber={roundNumber}
      totalRounds={totalRounds}
      showHp={showHp}
      timeLeft={timeLeft}
      showChat={showChat}
      setShowChat={setShowChat}
      gamemode={gamemode}
      showMap={showMap}
      openMap={openMap}
      setShowMap={setShowMap}
      hasGuessed={hasGuessed}
      hasOpenedMap={hasOpenedMap}
      handleGuess={handleGuess}
      chat={chat}
      localMutes={localMutes}
      sendChat={sendChat}
    />
  )
}
