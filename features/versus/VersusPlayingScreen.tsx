'use client'

import { useEffect, useRef, useState } from 'react'
import { Screen } from '@/components/redesign/Screen'
import { useLayout } from '@/components/redesign/useLayout'
import { useLowTimeFx } from '@/components/settings/lowTimeFx'
import type { ViewCommand } from '@/components/map/FloorPlanCanvas'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import { readMapView } from '@/features/game/mapViewMemory'
import PanoramaViewer, { type PanoramaViewerHandle } from '@/features/game/PanoramaViewer'
import { viewerPanoramaUrl } from '@/features/game/panoramaVariant'
import HotkeyHelp from '@/features/game/screen/HotkeyHelp'
import { lowFrom, useTicking } from '@/features/game/screen/lowTime'
import { HudTape, MapButton, PhotoZoom } from '@/features/game/screen/RoundHud'
import { roundHotkeys, useRoundMap } from '@/features/game/screen/useRoundMap'
import { useGameHotkeys } from '@/features/game/useGameHotkeys'
import { floorLabel, type Building, type Floor } from '@/lib/constants'
import { MODIFIERS, type ModifierKey } from '@/lib/gameSettings'
import { sfx } from '@/lib/redesign/sfx'
import { SFX_GROUPS } from '@/lib/redesign/sfxList'
import { modeRules } from '@/lib/versusModes'
import { clearViewModifiers } from '@/lib/versusPowerUps'
import { DEFAULT_START_HP, type PowerUpKey } from '@/lib/versusTypes'
import { BotTauntBubble } from './BotTauntBubble'
import { LeaveMatch } from './match/LeaveMatch'
import { MatchChat } from './match/MatchChat'
import { MatchHud } from './match/MatchHud'
import { notePhoto } from './match/matchLog'
import { PlayersStrip } from './match/PlayersStrip'
import { RoundIntro } from './match/RoundIntro'
import { ruleLine } from './match/rule'
import { whoShot } from './match/seats'
import { useFeed } from './match/useFeed'
import { POWER_UP_LOOK, powerUpBlocker, usePowerUpSelf, useSecondsUntil } from './match/usePowerUps'
import { WaitingCard } from './match/WaitingCard'
import { NarrowCircle, PowerUpPop, PowerUpStatus, PowerUpTray } from './PowerUpTray'
import { requestPowerUp, usePowerUpStore } from './powerUpStore'
import { ReconnectOverlay } from './ReconnectOverlay'
import { getVersusSocket } from './versusSocket'
import type { ChatMsg, RoomState } from './versusTypes'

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

/** How long the picture of a power-up stands in the middle after it goes off. */
const POP_MS = 1300

/**
 * A round of a match: the photo, and over it only what helps to shoot or to follow the others. Everything it shows comes from its props, so
 * a reload in the middle, a shot already given or a seat that only watches are all just other props (app/(app)/versus/page.tsx).
 */
export function VersusPlayingScreen({
  room, username, currentPanorama, activeModifiers, restriction, activeBotKey, botTaunt, socketDisconnected, onGiveUp,
  showLeaveConfirm, setShowLeaveConfirm, leaveRoom, roundNumber, totalRounds, showHp, timeLeft, showChat, setShowChat, gamemode,
  showMap, openMap, setShowMap, hasGuessed, hasOpenedMap, handleGuess, chat, localMutes, sendChat,
}: VersusPlayingScreenProps) {
  const { phone, width, height } = useLayout()
  const heart = useLowTimeFx()
  const seats = room?.players ?? []
  const me = seats.find((p) => p.username === username)
  const rules = modeRules(gamemode)
  const startHp = room?.settings?.startHp ?? DEFAULT_START_HP
  const roundSeconds = room?.settings?.timePerRound ?? 0
  /** Knocked out in an earlier round: this one is watched, not played. */
  const spectating = Boolean(me?.eliminated)
  const locked = hasGuessed || spectating

  /* ---- power-ups */
  const pu = usePowerUpSelf(room?.code, roundNumber)
  const pending = usePowerUpStore((s) => s.pending)
  const markers = usePowerUpStore((s) => s.markers)
  // +15 s: your own deadline stands on the clock instead of the room's.
  const ownLeft = useSecondsUntil(pu?.deadlineAt ?? null)
  const left = ownLeft ?? timeLeft
  const timeUp = roundSeconds > 0 && left === 0
  const viewModifiers = pu?.clearView ? clearViewModifiers(activeModifiers) : activeModifiers
  const used = new Set([...(markers.round === roundNumber ? markers.usernames : []), ...seats.filter((p) => p.usedPowerUp).map((p) => p.username)])
  /** The round in which your shot came after your time: the server does not count it, so the card says so. */
  const [lateRound, setLateRound] = useState<number | null>(null)
  const [pop, setPop] = useState<{ id: number; key: PowerUpKey } | null>(null)
  // Zawężenie frames its circle once; the next zoom of your own wins again. Kept with its round, because the map's commands start over in every round.
  const [hintFrame, setHintFrame] = useState<{ cmd: ViewCommand; afterSeq: number; round: number } | null>(null)

  /* ---- the round */
  const roundKey = `versus-${room?.code ?? '?'}-${roundNumber}`
  const map = useRoundMap(roundKey)
  const pano = useRef<PanoramaViewerHandle>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [readyRound, setReadyRound] = useState(0)
  const [times, setTimes] = useState(1)
  const [introMs] = useState(() => Math.min(600, Math.round((timeLeft ?? 60) * 150)))
  const shot = whoShot(room, roundNumber, username, hasGuessed)
  const feed = useFeed({ round: roundNumber, seats, me: username, shot, left: timeLeft, stress: Boolean(room?.settings?.guessStress), used, guessed: hasGuessed })
  const running = left !== null && !locked
  const low = left !== null && left <= lowFrom(roundSeconds)
  useTicking(running ? left : null, heart)

  useEffect(() => sfx.warm([...SFX_GROUPS.game, ...SFX_GROUPS.vs]), [])
  const code = room?.code
  useEffect(() => {
    if (code && currentPanorama) notePhoto(code, roundNumber, { imageUrl: currentPanorama.imageUrl, yaw: currentPanorama.initialYaw })
  }, [code, roundNumber, currentPanorama])
  useEffect(() => {
    if (!pop) return
    const t = setTimeout(() => setPop(null), POP_MS)
    return () => clearTimeout(t)
  }, [pop])

  function guess(x: number, y: number, floor: Floor, building: Building) {
    if (locked) return
    if (timeUp && room?.settings?.powerUps) setLateRound(roundNumber)
    sfx.play('guess')
    handleGuess(x, y, floor, building)
    setShowMap(false)
  }

  /** Q, E or a tap. False when there is nothing in that hand, so the key is free for something else. */
  function firePowerUp(slot: 0 | 1): boolean {
    if (!pu?.enabled || spectating) return false
    const key = pu.held[slot]
    if (!key) return false
    const why = powerUpBlocker(pu, key, { hasGuessed: locked, timeUp, pending })
    if (why) {
      feed.say(why, true)
      return true
    }
    const round = roundNumber
    const afterSeq = map.viewCommand?.seq ?? 0
    void requestPowerUp(getVersusSocket(), key).then((res) => {
      if (!res.ok) return feed.say(res.error, true)
      if (res.state.round !== round) return
      sfx.play(POWER_UP_LOOK[key].sound)
      setPop((was) => ({ id: (was?.id ?? 0) + 1, key }))
      const hint = res.state.hint
      if (key === 'extra_time') feed.say('+15 s dla ciebie')
      if (key === 'shield') feed.say('Tarcza czeka na następny cios')
      if (key === 'clear_view') feed.say('Czysty obraz do końca rundy')
      if (key === 'floor_hint' && hint?.kind === 'floor') {
        feed.say(`Cel jest na ${floorLabel(hint.building, hint.floor as Floor)}`)
        map.show(hint.building, hint.floor as Floor)
        openMap()
      }
      if (key === 'narrow' && hint?.kind === 'circle') {
        feed.say('Zawężenie: cel jest w kole na mapie')
        map.show(hint.building)
        const pad = hint.r * 1.15
        setHintFrame({ cmd: { type: 'frame', box: [hint.x - pad, hint.y - pad, hint.x + pad, hint.y + pad], seq: 1_000_000 + round, glide: true }, afterSeq, round })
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
      pano: () => pano.current,
      helpOpen,
      setHelpOpen,
      onPowerUp: pu?.enabled && !spectating ? firePowerUp : undefined,
    }),
    { enabled: !socketDisconnected && !showLeaveConfirm && !showChat },
  )

  const hint = pu?.hint ?? null
  const waiting = locked
  const todo = timeUp
    ? 'Czas minął, runda zaraz się kończy'
    : map.pin ? 'Pinezka stoi. Otwórz mapę i zgadnij.'
    : hasOpenedMap ? 'Wróć na mapę i postaw pinezkę.'
    : 'Rozejrzyj się i oddaj strzał na mapie!'
  const chips = [
    ...(gamemode !== 'standard' ? [rules.label] : []),
    ...(spectating ? ['Oglądasz jako widz'] : []),
    ...activeModifiers.map((m) => MODIFIERS[m]?.label ?? m),
  ]

  return (
    <Screen
      cls="gm stg m-versus wp8-live"
      wall={false}
      still
      behind={(
        <>
          <div className="wp8-pano">
            {currentPanorama && (
              <PanoramaViewer
                ref={pano}
                panoramaPath={viewerPanoramaUrl(currentPanorama.imageUrl)}
                className="h-full w-full"
                modifiers={viewModifiers}
                gamemode={restriction as 'standard' | 'no_move' | 'no_zoom' | 'no_move_no_zoom'}
                initialYaw={currentPanorama.initialYaw}
                onReady={() => setReadyRound(roundNumber)}
                onZoomed={setTimes}
                keysEnabled={!showMap && !helpOpen && !showChat}
              />
            )}
          </div>
          <div aria-hidden className="vig" />
          {running && low && heart && <div aria-hidden className="lowfx" />}
        </>
      )}
      overlay={(
        <>
          {showLeaveConfirm && <LeaveMatch rated={room?.kind === 'bot'} onStay={() => setShowLeaveConfirm(false)} onLeave={leaveRoom} />}
          <HotkeyHelp open={helpOpen} onClose={() => setHelpOpen(false)} hide={['next']} />
        </>
      )}
    >
      {/* The window, even where the layout is bigger than it: nothing on the photo may end up under its edge. */}
      <main id="tresc" tabIndex={-1} className="wp2-hud wp8-hud" style={{ width, height }}>
        {running && low && <p className="sr-only" role="status">Kończy się czas.</p>}
        <MatchHud
          phone={phone}
          round={roundNumber}
          total={totalRounds}
          rule={ruleLine({ room, gamemode, round: roundNumber, me, left: timeLeft, shot: locked })}
          value={showHp && !spectating ? me?.hp ?? startHp : me?.score ?? 0}
          unit={showHp && !spectating ? 'HP' : 'pkt'}
          left={left}
          low={low}
          onLeave={() => setShowLeaveConfirm(true)}
        />
        {(activeModifiers.length > 0 || pu?.enabled) && (
          <div className="wp8-chips">
            {pu?.enabled && !spectating && <span className="wp8-mine" aria-live="polite"><PowerUpStatus self={pu} /></span>}
            {activeModifiers.map((m) => {
              const off = !viewModifiers.includes(m)
              return <span key={m} className={`wp2-chip ${off ? 'wp8-off' : ''}`}>{MODIFIERS[m]?.label ?? m}{off && <span className="sr-only"> (wyłączony przez Czysty obraz)</span>}</span>
            })}
          </div>
        )}
        {seats.length > 1 && <PlayersStrip phone={phone} seats={seats} me={username} startHp={startHp} gamemode={gamemode} shot={shot} used={used} />}
        {feed.line && !showMap && <div key={feed.line.id} className={`vfeed stks ${feed.line.bad ? 'wp8-bad' : ''}`} role={feed.line.bad ? 'alert' : 'status'}><span className="tp">{feed.line.text}</span></div>}

        {!waiting && !showMap && (
          <>
            {pu?.enabled && <PowerUpTray self={pu} phone={phone} hasGuessed={locked} timeUp={timeUp} pending={pending} onUse={firePowerUp} onExplain={(text) => feed.say(text)} />}
            {times > 1.05 && <PhotoZoom times={times} onReset={() => pano.current?.resetZoom()} />}
            <div role="status"><HudTape>{todo}</HudTape></div>
            <MapButton phone={phone} pinned={Boolean(map.pin)} pressed={false} onOpen={openMap} />
            {!phone && <button type="button" className="wp2-keys" aria-label="Klawisze" aria-keyshortcuts="?" onClick={() => setHelpOpen(true)}>?</button>}
          </>
        )}
        {waiting && !showMap && <WaitingCard pin={hasGuessed ? readMapView(roundKey)?.pin ?? null : null} seats={seats} shot={shot} left={timeLeft} late={lateRound === roundNumber} spectating={spectating} username={username} />}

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
          building={map.building}
          onBuildingChange={map.show}
          viewCommand={hintFrame && hintFrame.round === roundNumber && hintFrame.afterSeq === (map.viewCommand?.seq ?? 0) ? hintFrame.cmd : map.viewCommand}
          onPinChange={map.setPin}
          hotkeys={false}
          planOverlay={hint?.kind === 'circle' && hint.building === map.building ? (api) => <NarrowCircle api={api} x={hint.x} y={hint.y} r={hint.r} /> : undefined}
          cornerExtra={hint && <span className="wp2-chip" style={{ background: POWER_UP_LOOK[hint.kind === 'circle' ? 'narrow' : 'floor_hint'].color, color: '#141118' }}>{hint.kind === 'circle' ? 'Zawężenie: cel jest w kole' : `Podpowiedź: cel na ${floorLabel(hint.building, hint.floor as Floor)}`}</span>}
        />

        <MatchChat
          phone={phone}
          chat={chat}
          muted={localMutes}
          username={username}
          people={seats.filter((p) => !p.isBot).length}
          canChat={!/#guest$/.test(username)}
          open={showChat}
          setOpen={setShowChat}
          send={sendChat}
          up={waiting}
          above={activeBotKey && botTaunt && <BotTauntBubble botKey={botTaunt.botKey} text={botTaunt.text} />}
        />
      </main>

      {pop && <PowerUpPop key={pop.id} power={pop.key} />}
      <RoundIntro
        key={roundKey}
        round={roundNumber}
        note={totalRounds !== null ? `z ${totalRounds}` : rules.hp ? 'do ostatniego HP' : 'do ostatniego gracza'}
        chips={chips}
        ready={readyRound === roundNumber}
        minMs={introMs}
      />
      {socketDisconnected && <ReconnectOverlay onGiveUp={onGiveUp} />}
    </Screen>
  )
}
