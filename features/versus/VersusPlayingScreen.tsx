'use client'

import { useRef, useState } from 'react'
import PanoramaViewer, { type PanoramaViewerHandle } from '@/features/game/PanoramaViewer'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import type { Floor, Building } from '@/lib/constants'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { UserAvatar } from '@/components/UserAvatar'
import { PlayerName } from '@/components/player/PlayerName'
import { GGMatchIntro } from '@/components/gg'
import GGCountdown from '@/components/gg/GGCountdown'
import GGLowTimeFx, { lowTimeStageProps, lowTimeThreshold, useLowTime } from '@/components/gg/GGLowTimeFx'
import HideShellChrome from '@/components/shell/HideShellChrome'
import { useGameHotkeys } from '@/features/game/useGameHotkeys'
import { roundHotkeys, useRoundMap } from '@/features/game/screen/useRoundMap'
import {
  HudButton,
  MapKeysChip,
  MapLauncher,
  RoundBottomLeft,
  RoundPlate,
  RoundTimer,
  RoundTopBar,
} from '@/features/game/screen/RoundHud'
import HotkeyHelp from '@/features/game/screen/HotkeyHelp'
import { viewerPanoramaUrl } from '@/features/game/panoramaVariant'
import { MODIFIERS, type ModifierKey } from '@/lib/gameSettings'
import { BotTauntBubble } from '@/features/versus/BotTauntBubble'
import { ChatPanel } from '@/features/versus/ChatPanel'
import { LeaveConfirmModal } from '@/features/versus/VersusConfirmModals'
import { ReconnectOverlay } from '@/features/versus/ReconnectOverlay'
import { DEFAULT_START_HP, hpThreshold } from '@/lib/versusTypes'
import type { ViewCommand } from '@/components/map/FloorPlanCanvas'
import { clearViewModifiers } from '@/lib/versusPowerUps'
import { getVersusSocket } from '@/features/versus/versusSocket'
import { requestPowerUp, usePowerUpStore } from '@/features/versus/powerUpStore'
import {
  NarrowCircle,
  PowerUpGrantPop,
  PowerUpMarkersChip,
  PowerUpNote,
  PowerUpStatusChips,
  PowerUpTray,
  PowerUpUsedTag,
  powerUpBlocker,
  usePowerUpSelf,
  useSecondsUntil,
} from '@/features/versus/PowerUpTray'
import { blitzFactor, duelMultiplier, formatFactor, formatMultiplier, modeRules } from '@/lib/versusModes'
import { ModIcon, MAP_THUMBNAIL_SRC, gamemodeMeta } from '@/features/versus/versusMeta'
import { CARD, PINK, PLATE, TAPE, hpColor } from '@/features/versus/versusTheme'
import type { ChatMsg, RoomState } from '@/features/versus/versusTypes'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Playing screen ─────────────────────────────────────────────────────────

interface VersusPlayingScreenProps {
  room: RoomState | null
  username: string
  currentPanorama: { imageUrl: string; initialYaw: number } | null
  activeModifiers: ModifierKey[]
  restriction: string
  activeBotKey: string | null
  botTaunt: { botKey: string; text: string } | null
  socketDisconnected: boolean
  /** Leave for the room list from the reconnect overlay. */
  onGiveUp?: () => void
  showLeaveConfirm: boolean
  setShowLeaveConfirm: (v: boolean) => void
  leaveRoom: () => void
  roundNumber: number
  /** The round cap, or null in an elimination match without one. */
  totalRounds: number | null
  showHp: boolean
  timeLeft: number | null
  showChat: boolean
  setShowChat: (v: boolean) => void
  gamemode: string
  showMap: boolean
  openMap: () => void
  setShowMap: (v: boolean) => void
  hasGuessed: boolean
  hasOpenedMap: boolean
  handleGuess: (x: number, y: number, floor: Floor, building: Building) => void
  chat: ChatMsg[]
  localMutes: Set<string>
  sendChat: (text: string) => void
}

export function VersusPlayingScreen({
  room, username, currentPanorama, activeModifiers, restriction, activeBotKey, botTaunt,
  socketDisconnected, onGiveUp, showLeaveConfirm, setShowLeaveConfirm, leaveRoom,
  roundNumber, totalRounds, showHp, timeLeft, showChat, setShowChat, gamemode,
  showMap, openMap, setShowMap, hasGuessed, hasOpenedMap, handleGuess,
  chat, localMutes, sendChat,
}: VersusPlayingScreenProps) {
  const allPlayersInGame = room?.players ?? []
  const myPlayerData = allPlayersInGame.find((p) => p.username === username)
  const myScore = myPlayerData?.score ?? 0
  const startHp = room?.settings?.startHp ?? DEFAULT_START_HP
  const myHp = myPlayerData?.hp ?? startHp
  const myFrameEffect = myPlayerData?.frameEffect
  const myAvatarUrl = myPlayerData?.avatarUrl
  const rules = modeRules(gamemode)
  const modeMeta = gamemodeMeta(gamemode)
  // Seats still in first; in an HP mode by HP, otherwise by points.
  const sortedPlayers = [...allPlayersInGame].sort((a, b) =>
    (Number(a.eliminated) - Number(b.eliminated))
    || (rules.hp ? b.hp - a.hp : 0)
    || (b.score - a.score))
  const roundSeconds = room?.settings?.timePerRound ?? 0
  /** Knocked out earlier in the match: the round is watched, not played. */
  const spectating = Boolean(myPlayerData?.eliminated)
  const locked = hasGuessed || spectating

  // ── Power-ups (features/versus/PowerUpTray.tsx) ──
  const roomPowerUps = Boolean(room?.settings?.powerUps)
  const pu = usePowerUpSelf(room?.code, roundNumber)
  const puPending = usePowerUpStore((s) => s.pending)
  const puMarkers = usePowerUpStore((s) => s.markers)
  // +15 s: this seat's own deadline replaces the room's clock on screen.
  const personalLeft = useSecondsUntil(pu?.deadlineAt ?? null)
  const shownTimeLeft = personalLeft ?? timeLeft
  const timeUp = roundSeconds > 0 && shownTimeLeft === 0
  // Czysty obraz: this seat's panorama loses its visual modifiers this round.
  const viewModifiers = pu?.clearView ? clearViewModifiers(activeModifiers) : activeModifiers
  const usedNow = (name: string) =>
    (puMarkers.round === roundNumber && puMarkers.usernames.includes(name))
    || Boolean(allPlayersInGame.find((p) => p.username === name)?.usedPowerUp)
  const othersUsed = roomPowerUps
    ? allPlayersInGame.filter((p) => p.username !== username && usedNow(p.username)).map((p) => p.displayName || p.username)
    : []
  const showTray = Boolean(pu?.enabled) && !spectating && !showMap
  // A guess sent after this seat's time was up is refused by the server;
  // the status line says so instead of "Zgadnięto!".
  const [lateRound, setLateRound] = useState<number | null>(null)
  // Zawężenie frames its circle once; any later zoom key wins again. Kept
  // with its round: the map's own commands start over every round.
  const [hintFrame, setHintFrame] = useState<{ cmd: ViewCommand; afterSeq: number; round: number } | null>(null)
  const opponent = gamemode === 'duel' ? allPlayersInGame.find((p) => p.username !== username) : undefined
  // Blitz: what a guess right now would keep. The server measures it on its
  // own clock; this is the same formula on the round timer, for the chip.
  const blitzNow = rules.fixedTime && timeLeft !== null && roundSeconds > 0
    ? blitzFactor(timeLeft * 1000, roundSeconds * 1000)
    : null

  // Match intro, one per round. The curtain is `pointer-events-none`, so even
  // while it is up the player can open the map and guess: the round clock is
  // already running server-side and a decoration must never cost anyone a
  // second of it. That is also why the hold is much shorter than the solo one
  // and capped against the round length, and why the START that follows it
  // is a flash over the round rather than a 3-2-1 in front of it.
  const [panoReady, setPanoReady] = useState(false)
  const [introDone, setIntroDone] = useState(false)
  const [startShown, setStartShown] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [introRound, setIntroRound] = useState(roundNumber)
  // A new round means a new panorama and a new viewer, so the curtain comes
  // back down. This is React's documented "adjust state when a prop changes"
  // pattern rather than an effect: resetting in an effect renders the stale
  // state once first, and the repo's lint rule rejects it for that reason.
  if (introRound !== roundNumber) {
    setIntroRound(roundNumber)
    setPanoReady(false)
    setIntroDone(false)
    setStartShown(false)
  }
  const introMinMs = Math.min(600, Math.round((timeLeft ?? 60) * 1000 * 0.15))

  // The clock is the server's; it is running whenever it has a value and the
  // player has not answered yet. The pink clock is information and always
  // shows; the vignette, shake and heartbeat follow the Ustawienia switch.
  const clockRunning = shownTimeLeft !== null && !locked
  const lowTime = useLowTime({ timeLeft: shownTimeLeft, roundSeconds, running: clockRunning })
  const lowClock = shownTimeLeft !== null && shownTimeLeft <= (lowTimeThreshold(roundSeconds) || 10)

  const panoRef = useRef<PanoramaViewerHandle>(null)
  const roundKey = `versus-${room?.code ?? '?'}-${roundNumber}`
  const map = useRoundMap(roundKey)

  function guess(x: number, y: number, floor: Floor, building: Building) {
    if (locked) return
    if (timeUp && roomPowerUps) setLateRound(roundNumber)
    handleGuess(x, y, floor, building)
    setShowMap(false)
  }

  /** Q, E or a tap on a slot. False when there is nothing to use there. */
  function firePowerUp(slot: 0 | 1): boolean {
    if (!pu?.enabled || spectating) return false
    const key = pu.held[slot]
    if (!key) return false
    const blocker = powerUpBlocker(pu, key, { hasGuessed: locked, timeUp, pending: puPending })
    if (blocker) {
      usePowerUpStore.setState({ error: { id: Date.now(), text: blocker } })
      return true
    }
    const round = roundNumber
    const mapSeq = map.viewCommand?.seq ?? 0
    void requestPowerUp(getVersusSocket(), key).then((res) => {
      if (!res.ok || res.state.round !== round) return
      const hint = res.state.hint
      if (key === 'floor_hint' && hint?.kind === 'floor') {
        map.setFloor(hint.floor as Floor)
        openMap()
      } else if (key === 'narrow' && hint?.kind === 'circle') {
        const pad = hint.r * 1.15
        setHintFrame({
          cmd: { type: 'frame', box: [hint.x - pad, hint.y - pad, hint.x + pad, hint.y + pad], seq: 1_000_000 + round, glide: true },
          afterSeq: mapSeq,
          round,
        })
        openMap()
      }
    })
    return true
  }

  useGameHotkeys(
    () => roundHotkeys({
      mapAvailable: true,
      mapOpen: showMap,
      setMapOpen: (open) => (open ? openMap() : setShowMap(false)),
      map,
      canGuess: !locked,
      onGuess: (pin) => guess(pin.x, pin.y, pin.floor, pin.building),
      pano: () => panoRef.current,
      helpOpen,
      setHelpOpen,
      onPowerUp: pu?.enabled && !spectating ? firePowerUp : undefined,
    }),
    { enabled: !socketDisconnected && !showLeaveConfirm },
  )

  return (
    <div className="gg-swap-in fixed inset-0 z-[100] overflow-hidden bg-[#1B1524]">
      {/* The round covers the whole viewport, so the shell's HUD and dock step
          aside: hidden, not merely painted over, which also takes them out of
          the tab order and the accessibility tree while the round is on. */}
      <HideShellChrome hud dock />

      {/* The stage: panorama, vignette and HUD. It shakes in the last seconds
          (`translate`), so nothing `position: fixed` lives in it; the map
          sheet, the chat, the dialogs and the overlays are its siblings. */}
      <div className="absolute inset-0" data-gg-stage {...lowTimeStageProps(lowTime)}>
        <div className="gg-round-pano">
          {currentPanorama && (
            <PanoramaViewer
              ref={panoRef}
              panoramaPath={viewerPanoramaUrl(currentPanorama.imageUrl)}
              className="h-full w-full"
              modifiers={viewModifiers}
              gamemode={restriction as 'standard' | 'no_move' | 'no_zoom' | 'no_move_no_zoom'}
              initialYaw={currentPanorama.initialYaw}
              onReady={() => setPanoReady(true)}
              keysEnabled={!showMap && !helpOpen && !showChat}
            />
          )}
        </div>
        <span aria-hidden className="gg-dots pointer-events-none absolute inset-0 mix-blend-overlay opacity-40" />
        <span aria-hidden className="pointer-events-none absolute inset-0" style={{ boxShadow: 'inset 0 0 140px rgb(0 0 0 / 0.7)' }} />
        <GGLowTimeFx state={lowTime} />

        <RoundTopBar
          mapOpen={showMap}
          left={
            <>
              <RoundPlate round={roundNumber} total={totalRounds} />
              {showHp && !spectating && (
                <span className={`inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-0.5 px-2.5 py-1.5 sm:px-3 ${PLATE}`}>
                  <img src={ggArt('pixelHeart')} alt="" aria-hidden draggable={false} className="w-[18px]" />
                  <span className="font-num text-[15px] leading-none" style={{ color: hpColor(myHp, startHp) }}>{myHp}</span>
                  <span className="font-mono text-[11px] font-bold tracking-[1px] text-[#9587AE]">HP</span>
                  {gamemode === 'health_loss' && (
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#C2B2D8]">próg {hpThreshold(roundNumber)} pkt</span>
                  )}
                  {opponent && (
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#C2B2D8]">
                      rywal <span className="font-num text-[13px]" style={{ color: hpColor(opponent.hp, startHp) }}>{opponent.hp}</span>
                    </span>
                  )}
                  {gamemode === 'duel' && (
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-yellow)]">
                      obrażenia ×{formatMultiplier(duelMultiplier(roundNumber))}
                    </span>
                  )}
                </span>
              )}
              {blitzNow !== null && !locked && (
                <span className={`inline-flex items-center gap-2 px-2.5 py-1.5 sm:px-3 ${PLATE}`} aria-live="off">
                  <img src={modeMeta.icon} alt="" aria-hidden draggable={false} className="w-[16px]" />
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#C2B2D8]">tempo</span>
                  <span className="font-num text-[15px] leading-none tabular-nums text-[var(--gg-yellow)]">×{formatFactor(blitzNow)}</span>
                </span>
              )}
              {gamemode === 'sudden_death' && !spectating && (
                <span className={`${TAPE} -rotate-1 bg-[var(--gg-purple)] text-white`}>Złe piętro = odpadasz</span>
              )}
              {rules.teams && myPlayerData?.team && (
                <span className={`${TAPE} rotate-1 bg-[#B18FE0] text-[#141118]`}>Grasz za {myPlayerData.team}</span>
              )}
              {activeModifiers.length > 0 && (
                <div className="hidden max-w-[240px] flex-wrap gap-1.5 sm:flex">
                  {activeModifiers.map((m) => {
                    const mod = MODIFIERS[m]
                    // Czysty obraz took this one off this seat's panorama.
                    const off = !viewModifiers.includes(m)
                    return (
                      <span key={m} className={`${TAPE} -rotate-1 bg-[var(--gg-yellow)] text-[#141118] ${off ? 'line-through opacity-60' : ''}`}>
                        <ModIcon icon={mod?.icon} size={13} />
                        {mod?.label ?? m}
                        {off && <span className="sr-only"> (wyłączony przez Czysty obraz)</span>}
                      </span>
                    )
                  })}
                </div>
              )}
              {pu?.enabled && !spectating && <PowerUpStatusChips self={pu} />}
              <PowerUpMarkersChip names={othersUsed} />
            </>
          }
          center={shownTimeLeft !== null && <RoundTimer seconds={shownTimeLeft} running={clockRunning} low={lowClock} beat={lowTime.heartbeat} />}
          right={
            <>
              <span className={`flex min-w-0 items-center gap-2.5 px-2.5 py-1.5 sm:px-3 ${PLATE}`}>
                <span className="hidden shrink-0 sm:block">
                  <UserAvatar username={username} avatarUrl={myAvatarUrl} frameEffect={myFrameEffect} size={30} />
                </span>
                <span className="min-w-0">
                  <span className="hidden max-w-[90px] truncate font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#9587AE] sm:block">
                    Ty · {username}
                  </span>
                  <span className="block font-num text-base leading-none text-white tabular-nums">
                    <span className="sr-only">Twój wynik: </span>
                    {myScore.toLocaleString('pl-PL')}
                  </span>
                </span>
              </span>
              <HudButton label="Klawisze" onClick={() => setHelpOpen(true)} keyHint="?" tone="deep" className="hidden [@media(hover:hover)_and_(pointer:fine)]:flex">
                ?
              </HudButton>
              <HudButton label="Czat" onClick={() => setShowChat(!showChat)} pressed={showChat} tone={showChat ? 'pink' : 'deep'}>
                <img src={ggIcon('hexbtn', 'chat-a')} alt="" aria-hidden draggable={false} className="w-6" />
              </HudButton>
            </>
          }
        />

        {/* RIGHT PANEL: live leaderboard (desktop). Height-capped, because it
            shares the right-hand column with the map button below it. Its top
            follows the HUD row, which itself follows the notch. */}
        {sortedPlayers.length > 1 && (
          <div
            className="absolute z-10 hidden sm:flex sm:flex-col"
            style={{
              top: 'calc(max(1rem, env(safe-area-inset-top, 0px) + 0.5rem) + 66px)',
              right: 'max(12px, env(safe-area-inset-right, 0px))',
              width: '230px',
              // The power-up tray stacks over the map button in this column.
              maxHeight: showTray ? 'calc(100dvh - 400px)' : 'calc(100dvh - 230px)',
            }}
          >
            <div className={`flex min-h-0 flex-col overflow-hidden ${CARD}`}>
              <div className="gg-panel-head py-2">
                <span className="flex items-center gap-2">
                  <span aria-hidden className="h-2 w-2 border border-[#141118] bg-[var(--gg-pink)]" style={{ animation: 'ggpulse 2s ease-in-out infinite' }} />
                  <span className="font-num text-xs tracking-[2px] text-white">Ranking na żywo</span>
                </span>
                <img src={ggIcon('fun', 'trophy')} alt="" aria-hidden draggable={false} className="w-6" />
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">
              {sortedPlayers.map((p, i) => (
                <div
                  key={p.socketId}
                  className="flex items-center gap-2.5 border-b-2 border-dashed border-[var(--gg-rule)] px-3 py-2 last:border-b-0"
                  style={{
                    background: p.username === username ? 'rgb(255 61 154 / 0.12)' : 'transparent',
                    borderLeft: p.username === username ? `4px solid ${PINK}` : undefined,
                    opacity: p.eliminated ? 0.45 : 1,
                  }}
                >
                  <span className="w-4 flex-none text-center font-num text-[13px] text-[var(--gg-meta)]">{i + 1}</span>
                  <UserAvatar username={p.username} avatarUrl={p.avatarUrl} frameEffect={p.frameEffect} size={28} />
                  <span className="min-w-0 flex-1">
                    <PlayerName
                      name={p.displayName || p.username}
                      nameEffect={p.nameEffect}
                      fontName={p.fontName}
                      className="font-ui text-[13px] font-bold text-[var(--gg-ink)]"
                    />
                    {p.eliminated ? (
                      <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)]">
                        {gamemode === 'sudden_death' ? 'Widz' : 'Wyeliminowany'}
                      </span>
                    ) : (p.isBot || (rules.teams && p.team)) ? (
                      <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                        {p.isBot ? 'Bot' : `Klasa ${p.team}`}
                      </span>
                    ) : null}
                    {roomPowerUps && p.username !== username && usedNow(p.username) && <PowerUpUsedTag className="mt-0.5" />}
                  </span>
                  <span className="flex flex-none flex-col items-end gap-1">
                    <span className="font-num text-[13px] leading-none text-[var(--gg-yellow)]">{p.score.toLocaleString('pl-PL')}</span>
                    {rules.hp && !p.eliminated && (
                      <span className="flex items-center gap-1.5">
                        <span className="relative block h-[7px] w-10 border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
                          <span
                            className="absolute inset-y-px left-px"
                            style={{ width: `calc(${Math.max(0, Math.min(100, (p.hp / Math.max(1, startHp)) * 100))}% - 2px)`, background: hpColor(p.hp, startHp) }}
                          />
                        </span>
                        <span className="font-num text-[11px] leading-none tabular-nums" style={{ color: hpColor(p.hp, startHp) }}>{p.hp}</span>
                      </span>
                    )}
                  </span>
                </div>
              ))}
              </div>
            </div>
          </div>
        )}

        {/* BOTTOM RIGHT: the map button, same corner and geometry as solo. */}
        {!showMap && <MapLauncher onOpen={openMap} hasPin={Boolean(map.pin) && !locked} thumbnail={MAP_THUMBNAIL_SRC} />}
        {/* Over it: this seat's power-ups. Hidden with the map open, so it
            never covers the sheet's confirm bar. */}
        {showTray && pu && (
          <PowerUpTray
            self={pu}
            hasGuessed={locked}
            timeUp={timeUp}
            pending={puPending}
            onUse={(slot) => { firePowerUp(slot) }}
            note={<PowerUpNote />}
          />
        )}
        {showMap && <MapKeysChip canGuess={Boolean(map.pin) && !locked} />}

        {/* BOTTOM LEFT: status + leave */}
        <RoundBottomLeft>
          {spectating ? (
            <span role="status" className={`${TAPE} -rotate-1 bg-[var(--gg-purple)] text-[11px] text-white`}>
              Odpadłeś · oglądasz jako widz
            </span>
          ) : hasGuessed && lateRound === roundNumber ? (
            <span role="status" className={`${TAPE} -rotate-1 bg-[var(--gg-purple)] text-[11px] text-white`}>
              Czas minął, ten strzał się nie liczy
            </span>
          ) : hasGuessed ? (
            <span role="status" className={`${TAPE} -rotate-1 bg-[var(--gg-lime)] text-[11px] text-[#141118]`}>
              Zgadnięto! Czekam na {allPlayersInGame.length > 2 ? 'innych' : 'przeciwnika'}…
            </span>
          ) : timeUp && roomPowerUps ? (
            <span role="status" className={`${TAPE} -rotate-1 bg-[var(--gg-purple)] text-[11px] text-white`}>
              Czas minął · runda zaraz się kończy
            </span>
          ) : !hasOpenedMap ? (
            <span className={`${TAPE} rotate-1 bg-[var(--gg-yellow)] text-[11px] text-[#141118]`}>
              <span className="hidden sm:inline">Przeciągnij panoramę · otwórz mapę, aby wskazać</span>
              <span className="sm:hidden">Otwórz mapę, aby wskazać</span>
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setShowLeaveConfirm(true)}
            className="min-h-11 cursor-pointer border-0 border-b-[3px] border-dashed border-[#9587AE] bg-transparent px-1 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#C2B2D8] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Opuść
          </button>
        </RoundBottomLeft>
      </div>

      {/* Map sheet: full height on a phone, a drawer from `sm`. Keyed by the
          round, so the pin and the view start clean. */}
      <FloorPlanMap
        key={roundKey}
        presentation="sheet"
        open={showMap}
        onOpenChange={(open) => (open ? openMap() : setShowMap(false))}
        onGuess={guess}
        hasGuessed={locked}
        persistKey={roundKey}
        floor={map.floor}
        onFloorChange={map.setFloor}
        viewCommand={hintFrame && hintFrame.round === roundNumber && hintFrame.afterSeq === (map.viewCommand?.seq ?? 0) ? hintFrame.cmd : map.viewCommand}
        onPinChange={map.setPin}
        hotkeys={false}
        planOverlay={pu?.hint?.kind === 'circle'
          ? (api) => {
              const h = pu.hint
              return h?.kind === 'circle' ? <NarrowCircle api={api} x={h.x} y={h.y} r={h.r} /> : null
            }
          : undefined}
        cornerExtra={pu?.hint ? (
          <span className="inline-block border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-2 py-[3px] font-mono text-[11px] font-bold tracking-[1px] text-white">
            {pu.hint.kind === 'circle' ? 'Zawężenie: cel jest w kole' : `Podpowiedź: cel na piętrze ${pu.hint.floor}`}
          </span>
        ) : null}
      />

      {/* Chat panel */}
      {showChat && (
        <div className="absolute bottom-0 right-0 top-0 z-20 flex w-full flex-col border-l-[3px] border-[var(--gg-edge)] pt-[env(safe-area-inset-top)] sm:w-80">
          <ChatPanel
            messages={chat.filter((m) => !localMutes.has(m.username))}
            hiddenUsers={localMutes}
            onSend={sendChat}
            username={username}
            onClose={() => setShowChat(false)}
            canChat={!/#guest$/.test(username)}
          />
        </div>
      )}

      {!introDone && (
        <GGMatchIntro
          title={`Runda ${roundNumber}`}
          subtitle={totalRounds !== null ? `z ${totalRounds}` : rules.hp ? 'do ostatniego HP' : 'do ostatniego gracza'}
          chips={[
            ...(gamemode !== 'standard' ? [modeMeta.label] : []),
            ...(spectating ? ['Oglądasz jako widz'] : []),
            ...activeModifiers.map((m) => MODIFIERS[m].label),
          ]}
          ready={panoReady}
          minMs={introMinMs}
          ceilingMs={1800}
          onDone={() => setIntroDone(true)}
        />
      )}
      {/* START, over the round and never in front of it: the server clock is
          already running. */}
      {introDone && !startShown && <GGCountdown auto from={0} blocking={false} startMs={450} onDone={() => setStartShown(true)} />}

      {activeBotKey && botTaunt && <BotTauntBubble botKey={botTaunt.botKey} text={botTaunt.text} />}
      <PowerUpGrantPop />

      {socketDisconnected && <ReconnectOverlay position="absolute" onGiveUp={onGiveUp} />}
      {showLeaveConfirm && (
        <div className="absolute inset-0 z-50">
          <LeaveConfirmModal
            onLeave={leaveRoom}
            onStay={() => setShowLeaveConfirm(false)}
            message="Opuszczenie gry w trakcie rundy spowoduje rozłączenie z pokojem."
          />
        </div>
      )}
      <HotkeyHelp open={helpOpen} onClose={() => setHelpOpen(false)} hide={['next']} />
    </div>
  )
}
