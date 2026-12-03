'use client'

import { useEffect, useRef, useState } from 'react'
import { type Socket } from 'socket.io-client'
import { useSession } from 'next-auth/react'
import { useSearchParams, useRouter } from 'next/navigation'
import type { Floor, Building } from '@/lib/constants'
import { Loader2 } from 'lucide-react'
import { type ModifierKey } from '@/lib/gameSettings'
import { getVersusSocket, leaveVersusRoom } from '@/features/versus/versusSocket'
import type { ServerToClientEvents } from '@/lib/versusTypes'
import { ROUND_GAP_MS, FINISH_GAP_MS } from '@/lib/versusTypes'
import { GamePodium } from '@/features/versus/GamePodium'
import { VersusBrowserScreen } from '@/features/versus/VersusBrowserScreen'
import { VersusLobbyScreen } from '@/features/versus/VersusLobbyScreen'
import { VersusRoundResultsScreen } from '@/features/versus/VersusRoundResultsScreen'
import { VersusPlayingScreen } from '@/features/versus/VersusPlayingScreen'
import type {
  BotSettlement,
  ChatMsg,
  Phase,
  PlayerRoundResult,
  PodiumEntry,
  RoomInfo,
  RoomSettings,
  RoomState,
} from '@/features/versus/versusTypes'

/*
 * /versus: the client half of the multiplayer protocol (server half: lib/socket.ts).
 *
 * The page is a small state machine on `phase`:
 *   browser       room list, create / join by code, quick match, bot picker
 *   quick-match   waiting in the queue (server may offer a bot after a timeout)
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
 * The socket itself is a module singleton (features/versus/versusSocket.ts)
 * so it survives navigation; this page only binds its own handlers in the
 * effect below and removes exactly those on unmount. useVersusSession holds
 * the little state the floating VersusDock also needs (room, seat token).
 */

// -- Main Component ------------------------------------------------------------

export default function VersusPage() {
  const { data: session, status: sessionStatus } = useSession()
  const router = useRouter()
  const searchParams = useSearchParams()
  const socketRef = useRef<Socket | null>(null)
  const hasAutoJoinedRef = useRef(false)

  const [phase, setPhase] = useState<Phase>('browser')
  const [room, setRoom] = useState<RoomState | null>(null)
  const [roomCode, setRoomCode] = useState('')
  const [error, setError] = useState('')
  const [currentPanorama, setCurrentPanorama] = useState<{ imageUrl: string; initialYaw: number } | null>(null)
  const [roundNumber, setRoundNumber] = useState(1)
  const [totalRounds, setTotalRounds] = useState(5)
  const [gamemode, setGamemode] = useState<string>('standard')
  const [restriction, setRestriction] = useState<string>('none')
  const [timePerRound, setTimePerRound] = useState(0)
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const roundEndsAtRef = useRef<number | null>(null)
  const [nextRoundIn, setNextRoundIn] = useState<number | null>(null)
  const [roundResults, setRoundResults] = useState<PlayerRoundResult[]>([])
  const [roundPanorama, setRoundPanorama] = useState<{ floor: number; x: number; y: number } | null>(null)
  const [finalResults, setFinalResults] = useState<PodiumEntry[]>([])
  const [chat, setChat] = useState<ChatMsg[]>([])
  const [showMap, setShowMap] = useState(false)
  const [hasOpenedMap, setHasOpenedMap] = useState(false)
  const [showChat, setShowChat] = useState(false)
  const [hasGuessed, setHasGuessed] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [copied, setCopied] = useState(false)
  const [availableRooms, setAvailableRooms] = useState<RoomInfo[]>([])
  const [loadingRooms, setLoadingRooms] = useState(false)
  const [banModalTarget, setBanModalTarget] = useState<string | null>(null)
  const [localMutes, setLocalMutes] = useState<Set<string>>(new Set())
  const [quickMatchQueueCount, setQuickMatchQueueCount] = useState(1)

  /* ── Bots ────────────────────────────────────────────────────────────────
     A bot match is an ordinary room with one synthetic seat, so the lobby, the
     round loop and the podium all work unchanged; only these four pieces of
     presentation are new. */
  const [showBotPicker, setShowBotPicker] = useState(false)
  const [botPickerReason, setBotPickerReason] = useState<string | null>(null)
  const [suggestedBotKey, setSuggestedBotKey] = useState<string | null>(null)
  const [botBusy, setBotBusy] = useState(false)
  const [activeBotKey, setActiveBotKey] = useState<string | null>(null)
  const [botTaunt, setBotTaunt] = useState<{ botKey: string; text: string } | null>(null)
  const [botSettlement, setBotSettlement] = useState<BotSettlement | null>(null)
  const [playerElo, setPlayerElo] = useState(1000)
  const [openMenuFor, setOpenMenuFor] = useState<string | null>(null)
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false)
  const [lobbyCountdownEndsAt, setLobbyCountdownEndsAt] = useState<number | null>(null)
  const [showSettingsModal, setShowSettingsModal] = useState(false)
  const [activeModifiers, setActiveModifiers] = useState<ModifierKey[]>([])
  const [isMutedByHost, setIsMutedByHost] = useState(false)
  const [settingsSuggestion, setSettingsSuggestion] = useState<{ fromUsername: string; settings: Partial<Pick<RoomSettings, 'gamemode' | 'rounds' | 'timePerRound' | 'modifiers'>> } | null>(null)
  const roomCodeInputRef = useRef<HTMLInputElement>(null)
  const [socketDisconnected, setSocketDisconnected] = useState(false)
  const disconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const phaseRef = useRef<Phase>('browser')

  const guestParam = searchParams.get('guest')
  const username = session?.user?.name ?? guestParam ?? 'Gracz'
  const isAdmin = session?.user?.isAdmin
  const isModerator = session?.user?.isModerator
  const isHost = room?.hostUsername === username
  const showHp = gamemode === 'health_loss' || room?.settings?.gamemode === 'health_loss'

  // Guests may browse the Versus lobby; account-only actions prompt login.
  function requireAccount(): boolean {
    if (sessionStatus === 'authenticated' || guestParam) return true
    router.push('/login?callbackUrl=/versus')
    return false
  }

  // Keep phaseRef in sync so socket disconnect handler can read current phase without stale closure
  useEffect(() => { phaseRef.current = phase }, [phase])

  /* The bot picker states the odds against each opponent, which needs the
     player's own rating. One fetch on mount; a guest simply keeps the 1000
     default and sees the ladder as a newcomer would. */
  useEffect(() => {
    if (sessionStatus !== 'authenticated') return
    let cancelled = false
    fetch('/api/profile')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled && typeof d?.botElo === 'number') setPlayerElo(d.botElo) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [sessionStatus])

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

  // Timer for round countdown
  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    if (phase !== 'playing' || timePerRound <= 0) { setTimeLeft(null); return }

    const compute = () => roundEndsAtRef.current !== null
      ? Math.max(0, Math.ceil((roundEndsAtRef.current - Date.now()) / 1000))
      : null
    setTimeLeft(compute())

    timerRef.current = setInterval(() => {
      const left = compute()
      setTimeLeft(left)
      if (left !== null && left <= 0 && timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }, 500)
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [phase, timePerRound])

  // Auto-join from URL param — wait for session to resolve so username is correct
  useEffect(() => {
    if (sessionStatus === 'loading') return
    if (hasAutoJoinedRef.current) return
    const joinCode = searchParams.get('join')
    if (joinCode) {
      hasAutoJoinedRef.current = true
      const timer = setTimeout(() => { joinRoom(joinCode.toUpperCase()) }, 600)
      return () => clearTimeout(timer)
    }
    /* `?quick=1` is where /queue now lands. That page used to run a second,
       socket-free matchmaker that could never match anyone and then dropped the
       player into a solo game; this is the real queue. */
    if (searchParams.get('quick') === '1' && sessionStatus === 'authenticated') {
      hasAutoJoinedRef.current = true
      /* Paint the waiting panel on arrival instead of flashing the room browser
         for the 400ms the socket needs to come up; handleQuickMatch sets the
         same phase again when it actually emits. */
      setPhase('quick-match')
      const timer = setTimeout(() => { handleQuickMatch() }, 400)
      return () => clearTimeout(timer)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, sessionStatus])

  // Socket setup
  useEffect(() => {
    const socket = getVersusSocket()
    socketRef.current = socket

    /* Handlers are bound by reference so the cleanup can remove exactly these
       and leave the singleton's permanent ones (seat token, room state, kick)
       in place — `socket.off(event)` with no handler would strip those too,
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
    socketRef.current = socket

    on('room_updated', (r) => {
      setRoom(r)
      if (r.countdownEndsAt) setLobbyCountdownEndsAt(r.countdownEndsAt)
    })

    on('game_started', ({ panorama, roundNumber: rn, totalRounds: tr, gamemode: gm, restriction: restr, timePerRound: tpr, modifiers: mods, roundEndsAt: rea, initialYaw: yaw }) => {
      roundEndsAtRef.current = rea ?? null
      setCurrentPanorama({ ...panorama, initialYaw: yaw })
      setRoundNumber(rn)
      setTotalRounds(tr)
      setGamemode(gm)
      setRestriction(restr ?? 'none')
      setTimePerRound(tpr)
      setActiveModifiers(mods ?? [])
      setPhase('playing')
      setHasGuessed(false)
      setShowMap(false)
      setShowChat(false)
      setLobbyCountdownEndsAt(null)
    })

    on('round_timer_updated', ({ endsAt }) => {
      roundEndsAtRef.current = endsAt
      setTimeLeft(Math.max(0, Math.round((endsAt - Date.now()) / 1000)))
    })

    on('round_results', ({ results, panorama }: { results: PlayerRoundResult[]; panorama: { floor: number; x: number; y: number } }) => {
      setRoundResults(results)
      setRoundPanorama(panorama)
      setPhase('round-results')
      // Sync HP and eliminated status back into room.players so the live leaderboard stays accurate
      setRoom((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          players: prev.players.map((p) => {
            const r = results.find((r) => r.username === p.username)
            return r ? { ...p, score: r.totalScore, hp: r.hp, eliminated: r.eliminated } : p
          }),
        }
      })
    })

    on('game_finished', (results) => {
      setFinalResults(results)
      setPhase('finished')
    })

    on('chat_message', (msg) => setChat((c) => [...c.slice(-99), msg]))

    on('error', (msg) => setError(msg))

    on('kicked', () => {
      setPhase('browser')
      setRoom(null)
      setRoomCode('')
      setError('Zostałeś wyrzucony z pokoju')
    })

    on('player_muted', (u) => {
      setChat((c) => [...c, { username: 'System', text: `${u} został wyciszony`, timestamp: Date.now(), isSystem: true }])
    })

    on('player_eliminated', (u) => {
      setChat((c) => [...c, { username: 'System', text: `${u} został wyeliminowany!`, timestamp: Date.now(), isSystem: true }])
    })

    on('you_were_muted', () => setIsMutedByHost(true))
    on('settings_suggestion', (data) => setSettingsSuggestion(data))
    on('lobby_countdown', ({ endsAt }) => setLobbyCountdownEndsAt(endsAt))
    on('lobby_countdown_cancelled', () => setLobbyCountdownEndsAt(null))

    on('quickMatch:queueCount', (count) => setQuickMatchQueueCount(count))
    on('quickMatch:found', ({ roomCode: code }) => {
      /* The sheet can be open here: the server's no-opponent offer leaves you
         in the queue, so a real player may still turn up while you are reading
         the roster. A live opponent wins, and the sheet has to go with it or it
         floats over the lobby. */
      setShowBotPicker(false)
      setRoomCode(code)
      setPhase('lobby')
      setLobbyCountdownEndsAt(null)
    })

    /* Nobody turned up. The old behaviour here was to wait forever (socket
       queue) or to drop the player into a SOLO game (the /queue poller) --
       neither is what someone who pressed "1v1" asked for. Offer a bot. */
    on('quickMatch:noOpponent', ({ suggestedBotKey }) => {
      setSuggestedBotKey(suggestedBotKey)
      setBotPickerReason('Nikt się nie zgłosił. Zagraj z botem — ranking i tak leci.')
      setShowBotPicker(true)
    })

    on('bot_match:started', ({ roomCode: code, botKey }) => {
      setShowBotPicker(false)
      setBotBusy(false)
      setActiveBotKey(botKey)
      setBotTaunt(null)
      setRoomCode(code)
      setPhase('lobby')
      setLobbyCountdownEndsAt(null)
    })

    on('bot_taunt', ({ botKey, text }) => setBotTaunt({ botKey, text }))

    on('bot_match:settled', (data) => setBotSettlement(data))

    onReserved('disconnect', (reason: string) => {
      if (reason === 'io client disconnect') return
      setSocketDisconnected(true)
      disconnectTimerRef.current = setTimeout(() => {
        setSocketDisconnected(false)
        const p = phaseRef.current
        if (p === 'playing' || p === 'lobby' || p === 'round-results') {
          setPhase('browser')
          setRoom(null)
          setRoomCode('')
          setError('Połączenie zostało przerwane. Dołącz ponownie do pokoju.')
        }
      }, 6000)
    })

    onReserved('connect', () => {
      if (disconnectTimerRef.current) { clearTimeout(disconnectTimerRef.current); disconnectTimerRef.current = null }
      setSocketDisconnected(false)
    })

    return () => {
      for (const [event, fn] of bound) socket.off(event as never, fn as never)
    }
  }, [])

  // Next-round countdown.
  //
  // Seeded from the server's own gap, not from a hand-picked number. It used to
  // start at 9 against a 5 s server gap, so the badge read 00:04 at the moment
  // the round actually started and hit 00:00 five seconds late. The last round
  // is held longer so the final scores can be read before the podium.
  useEffect(() => {
    if (phase !== 'round-results') { setNextRoundIn(null); return }
    const gapMs = roundNumber >= totalRounds ? FINISH_GAP_MS : ROUND_GAP_MS
    setNextRoundIn(Math.round(gapMs / 1000))
    const id = setInterval(() => {
      setNextRoundIn((prev) => {
        if (prev === null || prev <= 1) { clearInterval(id); return 0 }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(id)
  }, [phase, roundNumber, totalRounds])

  // Auto-refresh room list
  useEffect(() => {
    if (phase !== 'browser') return
    fetchRooms()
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

  function createRoom(opts: { name: string; maxPlayers: number; isPrivate: boolean; gamemode: string; restriction: string; rounds: number; timePerRound: number; modifiers: ModifierKey[]; guessStress: boolean; guessStressPercent: number }) {
    if (!requireAccount()) return
    socketRef.current?.emit('create_room', { username, ...opts }, (code: string) => {
      setRoomCode(code)
      setPhase('lobby')
      setShowCreateModal(false)
    })
  }

  function joinRoom(code: string) {
    if (!requireAccount()) return
    setError('')
    socketRef.current?.emit('join_room', { roomCode: code, username }, (ok: boolean, err?: string) => {
      if (ok) { setRoomCode(code); setPhase('lobby') }
      else setError(err ?? 'Błąd dołączania')
    })
  }

  function handleReady(ready: boolean) {
    socketRef.current?.emit('set_ready', ready)
  }

  function handleGuess(x: number, y: number, floor: Floor, _building: Building) {
    socketRef.current?.emit('submit_guess', { guessedX: x, guessedY: y, guessedFloor: floor })
    setHasGuessed(true)
  }

  function openMap() {
    setShowMap(true)
    if (!hasOpenedMap) setHasOpenedMap(true)
  }

  function sendChat(text: string) {
    socketRef.current?.emit('send_chat', text)
  }

  function copyCode() {
    navigator.clipboard.writeText(`${window.location.origin}/versus/${roomCode}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function leaveRoom() {
    // Goes through the module so the seat is released AND the dock stops
    // claiming we are still in a room.
    leaveVersusRoom()
    setPhase('browser')
    setRoom(null)
    setRoomCode('')
    setChat([])
    setLobbyCountdownEndsAt(null)
    setShowLeaveConfirm(false)
    setIsMutedByHost(false)
    setSettingsSuggestion(null)
  }

  function handleKickPlayer(targetUsername: string) {
    socketRef.current?.emit('kick_player', targetUsername)
  }

  function handleMutePlayer(targetUsername: string) {
    socketRef.current?.emit('mute_player', targetUsername)
    setChat((c) => [...c, { username: 'System', text: `${targetUsername} został wyciszony`, timestamp: Date.now(), isSystem: true }])
  }

  function handleLocalMutePlayer(targetUsername: string) {
    setLocalMutes((mutes) => {
      const next = new Set(mutes)
      if (next.has(targetUsername)) next.delete(targetUsername)
      else next.add(targetUsername)
      return next
    })
  }

  async function handleBanPlayer(days: number | null, reason: string) {
    if (!banModalTarget) return
    try {
      await fetch(`/api/moderate/users/${banModalTarget}/ban`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      })
      setChat((c) => [...c, { username: 'System', text: `${banModalTarget} został zablokowany`, timestamp: Date.now(), isSystem: true }])
    } catch {}
    setBanModalTarget(null)
  }

  function handleSuggestSettings(opts: { gamemode: string; rounds: number; timePerRound: number; modifiers: ModifierKey[] }) {
    socketRef.current?.emit('suggest_settings', opts)
  }

  function handleAcceptSuggestion() {
    if (!settingsSuggestion?.settings) return
    const { gamemode, rounds, timePerRound, modifiers } = settingsSuggestion.settings
    socketRef.current?.emit('change_settings', { gamemode, rounds, timePerRound, modifiers })
    setSettingsSuggestion(null)
  }

  /** The lobby settings modal doubles as "change settings" (host) and "suggest
      settings" (everyone else) — same form, different verb on submit. */
  function handleRoomSettingsSubmit(opts: { name: string; maxPlayers: number; isPrivate: boolean; gamemode: string; restriction: string; rounds: number; timePerRound: number; modifiers: ModifierKey[]; guessStress: boolean; guessStressPercent: number }) {
    if (isHost) {
      socketRef.current?.emit('change_settings', {
        gamemode: opts.gamemode as RoomSettings['gamemode'],
        restriction: opts.restriction,
        maxPlayers: opts.maxPlayers,
        rounds: opts.rounds,
        timePerRound: opts.timePerRound,
        modifiers: opts.modifiers,
        guessStress: opts.guessStress,
        guessStressPercent: opts.guessStressPercent,
      } as Parameters<typeof socketRef.current.emit>[1])
    } else {
      handleSuggestSettings(opts)
    }
  }

  function handleQuickMatch() {
    if (!requireAccount()) return
    setPhase('quick-match')
    setQuickMatchQueueCount(1)
    socketRef.current?.emit('quickMatch:join', { username })
  }

  function handleCancelQuickMatch() {
    socketRef.current?.emit('quickMatch:cancel')
    setPhase('browser')
  }

  /* The bot offer used to be reachable only by sitting through the 25s server
     timeout. This is the same offer, on demand, from the waiting panel: leave
     the queue first so nobody gets yanked into a live lobby mid-pick. */
  function handleQuickMatchBot() {
    handleCancelQuickMatch()
    openBotPicker('Nie czekasz na nikogo. Wybierz bota i grasz od razu.')
  }

  function openBotPicker(reason?: string) {
    if (!requireAccount()) return
    setBotPickerReason(reason ?? null)
    setSuggestedBotKey(null)
    setShowBotPicker(true)
  }

  function handlePickBot(botKey: string) {
    if (!requireAccount()) return
    setBotBusy(true)
    // socketRef holds an untyped socket.io Socket, so the ack signature comes
    // from the shared contract by hand rather than by inference.
    socketRef.current?.emit('bot_match:start', { username, botKey }, (ok: boolean, codeOrError?: string) => {
      setBotBusy(false)
      if (!ok) {
        setShowBotPicker(false)
        setError(codeOrError ?? 'Nie udało się rozpocząć gry z botem')
        return
      }
      // `bot_match:started` does the phase change; this callback only reports
      // failures, so a dropped event cannot leave the button spinning forever.
    })
  }

  const xpBonus = room ? Math.round((room.players.length - 1) * 10) : 0

  // ── Auth guard ───────────────────────────────────────────────────────────────

  if (sessionStatus === 'loading') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--gg-paper)]">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--gg-pink)]" />
        <span className="gg-meta">Ładowanie areny…</span>
      </div>
    )
  }

  // ── Browser ──────────────────────────────────────────────────────────────────
  if (phase === 'browser' || phase === 'quick-match') return (
    <VersusBrowserScreen
      phase={phase}
      session={session}
      showCreateModal={showCreateModal}
      setShowCreateModal={setShowCreateModal}
      createRoom={createRoom}
      quickMatchQueueCount={quickMatchQueueCount}
      handleCancelQuickMatch={handleCancelQuickMatch}
      handleQuickMatchBot={handleQuickMatchBot}
      showBotPicker={showBotPicker}
      setShowBotPicker={setShowBotPicker}
      playerElo={playerElo}
      suggestedBotKey={suggestedBotKey}
      botPickerReason={botPickerReason}
      botBusy={botBusy}
      handlePickBot={handlePickBot}
      error={error}
      setError={setError}
      roomCodeInputRef={roomCodeInputRef}
      joinRoom={joinRoom}
      fetchRooms={fetchRooms}
      loadingRooms={loadingRooms}
      availableRooms={availableRooms}
      copied={copied}
      setCopied={setCopied}
      handleQuickMatch={handleQuickMatch}
      openBotPicker={openBotPicker}
    />
  )

  // ── Lobby ──────────────────────────────────────────────────────────────────

  if (phase === 'lobby') {
    return (
      <VersusLobbyScreen
        room={room}
        roomCode={roomCode}
        username={username}
        isHost={isHost}
        isAdmin={isAdmin}
        isModerator={isModerator}
        localMutes={localMutes}
        openMenuFor={openMenuFor}
        setOpenMenuFor={setOpenMenuFor}
        handleKickPlayer={handleKickPlayer}
        handleMutePlayer={handleMutePlayer}
        handleLocalMutePlayer={handleLocalMutePlayer}
        banModalTarget={banModalTarget}
        setBanModalTarget={setBanModalTarget}
        handleBanPlayer={handleBanPlayer}
        showSettingsModal={showSettingsModal}
        setShowSettingsModal={setShowSettingsModal}
        onSettingsSubmit={handleRoomSettingsSubmit}
        copied={copied}
        copyCode={copyCode}
        showChat={showChat}
        setShowChat={setShowChat}
        chat={chat}
        sendChat={sendChat}
        socketDisconnected={socketDisconnected}
        showLeaveConfirm={showLeaveConfirm}
        setShowLeaveConfirm={setShowLeaveConfirm}
        leaveRoom={leaveRoom}
        error={error}
        isMutedByHost={isMutedByHost}
        settingsSuggestion={settingsSuggestion}
        setSettingsSuggestion={setSettingsSuggestion}
        handleAcceptSuggestion={handleAcceptSuggestion}
        lobbyCountdownEndsAt={lobbyCountdownEndsAt}
        xpBonus={xpBonus}
        handleReady={handleReady}
        showHp={showHp}
      />
    )
  }

  // ── Finished ───────────────────────────────────────────────────────────────

  if (phase === 'finished') return (
    <GamePodium
      results={finalResults}
      username={username}
      gameId={roomCode}
      onPlayAgain={() => { setPhase('lobby'); setFinalResults([]) }}
      onLeave={leaveRoom}
      botSettlement={botSettlement}
    />
  )

  // ── Round Results ──────────────────────────────────────────────────────────

  if (phase === 'round-results') {
    return (
      <VersusRoundResultsScreen
        username={username}
        socketDisconnected={socketDisconnected}
        roundNumber={roundNumber}
        totalRounds={totalRounds}
        roundPanorama={roundPanorama}
        roundResults={roundResults}
        nextRoundIn={nextRoundIn}
        showHp={showHp}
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
