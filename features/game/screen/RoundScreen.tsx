'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { say } from '@/components/redesign/app/say'
import { Screen } from '@/components/redesign/Screen'
import { Btn } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { useLowTimeFx } from '@/components/settings/lowTimeFx'
import type { Building } from '@/lib/constants'
import { MODIFIERS, type GameSettings } from '@/lib/gameSettings'
import { sfx } from '@/lib/redesign/sfx'
import { SFX_GROUPS } from '@/lib/redesign/sfxList'
import FloorPlanMap from '../FloorPlanMap'
import type { PlacedPin } from '../mapViewMemory'
import PanoramaViewer, { type PanoramaViewerHandle } from '../PanoramaViewer'
import { useGameHotkeys } from '../useGameHotkeys'
import type { PanoramaInfo, RoundResult } from '../useGameStore'
import HotkeyHelp from './HotkeyHelp'
import { LeaveGame } from './LeaveGame'
import { lowFrom, useSecondsLeft, useTicking } from './lowTime'
import { ResultFoot } from './ResultFoot'
import { RoundCover } from './RoundCover'
import { Clock, HudTape, LeaveButton, MapButton, PhotoZoom, PlaceTape, RoundCount, Score } from './RoundHud'
import { SoloSettingsSheet } from '../settings/SoloSettingsSheet'
import { roundHotkeys, useRoundMap } from './useRoundMap'
import { useLeaving } from './useLeaving'

/** The game of a round, whichever store it lives in: a player's or a guest's. */
export interface RoundGame {
  /** unlike any other game's */
  id: string
  round: number
  total: number
  score: number
  rounds: RoundResult[]
  photo: PanoramaInfo
  /** the answer is on the map */
  answered: boolean
  /** a guess or the next round is on its way */
  busy: boolean
}

interface Props {
  game: RoundGame
  /** Handicaps and the time limit. A guest has none. */
  rules?: Pick<GameSettings, 'modifiers' | 'gamemode' | 'timePerRound'>
  /** When the clock runs out; null before it starts. */
  endsAt?: number | null
  /** The photo is on the screen and nothing covers it: the time starts. */
  onSeen?: () => void
  /** `null`: the time is up and no pin stands. False when it did not get to the server. */
  onGuess: (pin: PlacedPin | null) => Promise<boolean>
  /** The next round, or the end of the game after the last one. False when the server did not answer. */
  onNext: () => Promise<boolean>
  /** The way out. The game is over when it is called. */
  onLeave: (go: (href: string) => void) => void
  /** A new game with these settings, instead of this one. A guest has none. */
  onPlay?: (settings: GameSettings) => void
  home: string
}

/** The cover stays at least this long, so it can be read and does not flicker. */
const COVER_MS = 650
const COVER_FADE_MS = 260
/** A guess that did not get through after the time ran out is sent again by itself. */
const AGAIN_MS = 2500
const NO_RULES = { modifiers: [], gamemode: 'standard', timePerRound: 0 } satisfies Props['rules']

interface Moment {
  key: string
  mapOpen: boolean
  /** the photo: on its way, there, there with the cover gone, not coming */
  photo: 'coming' | 'there' | 'seen' | 'lost'
  /** how many times closer than at the start */
  times: number
  /** the photo without the handicaps, after the answer */
  plain: boolean
}
const newMoment = (key: string, answered: boolean): Moment => ({ key, mapOpen: false, photo: answered ? 'seen' : 'coming', times: 1, plain: false })

/** One round, from the photo to the points: the photo is the screen, and the map is a sheet of paper over it. */
export function RoundScreen({ game, rules = NO_RULES, endsAt = null, onSeen, onGuess, onNext, onLeave, onPlay, home }: Props) {
  const { phone, width, height } = useLayout()
  const heart = useLowTimeFx()
  const pano = useRef<PanoramaViewerHandle>(null)
  const roundKey = `${game.id}-${game.round}`
  const map = useRoundMap(roundKey)
  const [moment, setMoment] = useState(() => newMoment(roundKey, game.answered))
  if (moment.key !== roundKey) setMoment(newMoment(roundKey, game.answered))
  const change = (next: Partial<Moment>) => setMoment((m) => (m.key === roundKey ? { ...m, ...next } : m))
  /** The start of the game stood under the same words. */
  const [firstRound] = useState(game.round)
  /** what lies over the game: the question about leaving, or the settings of the next one */
  const [over, setOver] = useState<'ask' | 'settings' | null>(null)
  const [leaving, setLeaving] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [keyDown, setKeyDown] = useState(false)

  const { answered, busy } = game
  const result = answered ? (game.rounds.find((r) => r.roundNumber === game.round) ?? null) : null
  const looking = !answered
  const mapOpen = answered || moment.mapOpen
  const covered = looking && (moment.photo === 'coming' || moment.photo === 'there')

  useEffect(() => sfx.warm(SFX_GROUPS.game), [])

  /* ---------------------------------------------------------------- the cover and the clock */

  // Both have to be over: the photo's journey and the time to read "RUNDA 3".
  const [readable, setReadable] = useState<string | null>(null)
  useEffect(() => {
    const t = window.setTimeout(() => setReadable(roundKey), COVER_MS)
    return () => window.clearTimeout(t)
  }, [roundKey])
  const lifting = looking && moment.photo === 'there' && readable === roundKey
  const seen = useEffectEvent(() => {
    change({ photo: 'seen' })
    onSeen?.()
  })
  useEffect(() => {
    if (!lifting) return
    const t = window.setTimeout(seen, COVER_FADE_MS)
    return () => window.clearTimeout(t)
  }, [lifting])

  const limit = rules.timePerRound
  const left = useSecondsLeft(looking && !leaving ? endsAt : null, limit)
  const low = left !== null && left <= lowFrom(limit)
  useTicking(left, heart)

  /* ---------------------------------------------------------------- guess, result, next */

  const tries = useRef(0)
  async function guess(pin: PlacedPin | null, late = false) {
    if (!looking || busy) return
    if (!tries.current) sfx.play(late ? 'bell' : 'guess')
    tries.current += 1
    if (await onGuess(pin)) {
      tries.current = 0
      return
    }
    say(late ? 'Czas minął, a serwer nie odpowiada. Próbuję wysłać jeszcze raz.' : 'Strzał nie doszedł. Sprawdź internet i spróbuj jeszcze raz.', { bad: true, id: 'guess' })
  }

  const timeUp = looking && left === 0
  // A pin that stands on the map counts: somebody was about to send it.
  const onTimeUp = useEffectEvent(() => void guess(map.pin, true))
  useEffect(() => {
    if (!timeUp || busy) return
    const t = window.setTimeout(onTimeUp, tries.current ? AGAIN_MS : 0)
    return () => window.clearTimeout(t)
  }, [timeUp, busy])

  const known = useRef(result)
  const announce = useEffectEvent((r: RoundResult) => {
    const at = left === 0 || r.skipped ? 1.1 : 0.2
    if (!r.skipped && !r.wrongFloor && !r.lost) sfx.play('line', { at })
    if (r.score > 0) window.setTimeout(() => sfx.roll(600), (at + 0.35) * 1000)
    sfx.play(r.score >= 500 ? 'great' : r.score >= 250 ? 'good' : 'bad', { at: at + 0.75 })
  })
  useEffect(() => {
    if (known.current === result) return
    known.current = result
    if (result) announce(result)
  }, [result])

  const last = game.round >= game.total
  function next() {
    if (!answered || busy) return
    sfx.play('next')
    void onNext().then((ok) => {
      if (!ok) say(last ? 'Serwer nie policzył gry. Nic nie przepadło, spróbuj jeszcze raz.' : 'Nie udało się wczytać kolejnej rundy. Spróbuj jeszcze raz.', { bad: true, id: 'next' })
    })
  }

  /* ---------------------------------------------------------------- the map, the ways out, the keys */

  function setMap(open: boolean) {
    if (!looking || open === moment.mapOpen) return
    change({ mapOpen: open })
    sfx.play(open ? 'map' : 'close')
  }

  const leave = useLeaving({
    game: game.id,
    playing: true,
    home,
    onBack: () => {
      if (looking && moment.mapOpen && !over) setMap(false)
      else setOver(over ? null : 'ask')
      return true
    },
  })

  useEffect(() => {
    if (!keyDown) return
    const t = window.setTimeout(() => setKeyDown(false), 160)
    return () => window.clearTimeout(t)
  }, [keyDown])

  useGameHotkeys(
    () => {
      const keys = roundHotkeys({
        mapAvailable: looking,
        mapOpen,
        setMapOpen: setMap,
        map,
        canGuess: looking && !busy,
        onGuess: (pin) => void guess(pin),
        pano: () => pano.current,
        helpOpen,
        setHelpOpen,
        onNext: answered ? next : undefined,
      })
      return {
        ...keys,
        toggleMap: (m) => {
          setKeyDown(true)
          return keys.toggleMap?.(m)
        },
      }
    },
    { enabled: !covered && !over },
  )

  /* ---------------------------------------------------------------- */

  const mods = rules.modifiers
  const hint = map.pin
    ? 'Pinezka stoi. Otwórz mapę i zgadnij.'
    : moment.photo === 'lost'
      ? 'Możesz też strzelać w ciemno. Otwórz mapę.'
      : phone ? 'Rozejrzyj się i otwórz mapę! Dwa palce przybliżają.' : 'Rozejrzyj się i otwórz mapę! Kółko przybliża.'

  return (
    <Screen
      cls="gm m-solo wp2-round"
      wall={false}
      still
      behind={(
        <>
          <div className="wp2-pano" role="region" aria-label="Panorama. Przeciągnij, żeby się rozejrzeć, przybliż kółkiem albo dwoma palcami">
            <PanoramaViewer
              ref={pano}
              panoramaPath={game.photo.viewerUrl ?? game.photo.imageUrl}
              modifiers={moment.plain ? [] : mods}
              gamemode={answered ? 'standard' : rules.gamemode}
              onReady={() => change({ photo: answered ? 'seen' : 'there' })}
              // The server's clock runs without the photo, so the player's does too.
              onError={() => { change({ photo: 'lost' }); onSeen?.() }}
              onZoomed={(times) => change({ times })}
              loader={!covered}
              keysEnabled={!covered && !over && !helpOpen && (answered || !mapOpen)}
            />
          </div>
          <div aria-hidden className="vig" />
          {low && heart && <div aria-hidden className="lowfx" />}
        </>
      )}
      overlay={(
        <>
          {covered && <RoundCover key={roundKey} round={game.round} note={`z ${game.total}`} chips={mods.map((m) => MODIFIERS[m].label)} still={game.round === firstRound} gone={lifting} />}
          <HotkeyHelp open={helpOpen} onClose={() => setHelpOpen(false)} hide={['powerUp1', 'powerUp2', 'chat']} />
          {over === 'ask' && (
            <LeaveGame
              onStay={() => setOver(null)}
              onLeave={() => {
                setLeaving(true)
                setOver(null)
                onLeave(leave)
              }}
              onSettings={onPlay && (() => setOver('settings'))}
            />
          )}
          {onPlay && <SoloSettingsSheet open={over === 'settings'} onClose={() => setOver(null)} onPlay={onPlay} />}
        </>
      )}
    >
      {/* The window, even where the layout is taller than it: nothing on the photo may end up under its edge. */}
      <main id="tresc" tabIndex={-1} className="wp2-hud" style={{ width, height }}>
        <LeaveButton onClick={() => setOver('ask')} />
        <RoundCount phone={phone} round={game.round} total={game.total} rounds={game.rounds} />
        <Score total={game.score} />
        {looking && limit > 0 && <Clock left={left ?? limit} low={low} />}
        {low && <p className="sr-only" role="status">Kończy się czas.</p>}

        {looking && !mapOpen && (
          <>
            {mods.length > 0 && <div className="wp2-mods" role="group" aria-label="Utrudnienia">{mods.map((m) => <span key={m} className="wp2-chip">{MODIFIERS[m].label}</span>)}</div>}
            {moment.times > 1.05 && <PhotoZoom times={moment.times} onReset={() => pano.current?.resetZoom()} />}
            <HudTape>{hint}</HudTape>
            <MapButton phone={phone} pinned={Boolean(map.pin)} pressed={keyDown} onOpen={() => setMap(true)} />
            {!phone && <button type="button" className="wp2-keys" aria-label="Klawisze" aria-keyshortcuts="?" onClick={() => setHelpOpen(true)}>?</button>}
          </>
        )}

        {result && (
          <div className="wp2-after">
            {result.correctName && <PlaceTape name={result.correctName} />}
            <div className="wp2-afterb">
              {mods.length > 0 && <Btn small tone="c" aria-pressed={moment.plain} onClick={() => change({ plain: !moment.plain })}>{moment.plain ? 'Z utrudnieniem' : 'Bez utrudnień'}</Btn>}
              <Btn small tone="c" aria-keyshortcuts="R" onClick={() => pano.current?.resetView()}>Widok ze startu</Btn>
            </div>
          </div>
        )}

        <FloorPlanMap
          key={roundKey}
          presentation="sheet"
          open={mapOpen}
          onOpenChange={looking ? setMap : undefined}
          onGuess={(x, y, floor, building: Building) => void guess({ x, y, floor, building, seq: 0 })}
          hasGuessed={answered}
          result={result?.lost ? null : result}
          busy={busy}
          persistKey={roundKey}
          floor={map.floor}
          onFloorChange={map.setFloor}
          building={map.building}
          onBuildingChange={map.show}
          viewCommand={map.viewCommand}
          onPinChange={map.setPin}
          hotkeys={false}
          footer={result && <ResultFoot phone={phone} result={result} last={last} busy={busy} onNext={next} />}
        />
      </main>
    </Screen>
  )
}
