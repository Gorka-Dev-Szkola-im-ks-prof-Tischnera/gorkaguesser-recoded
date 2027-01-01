'use client'

import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { GuessPinDecor } from '@/components/guessPins'
import FloorPlanCanvas, { type PlanApi, type PlanView, type ViewCommand } from '@/components/map/FloorPlanCanvas'
import { planFrame, type PlanPoint } from '@/components/map/planView'
import { planName } from '@/components/redesign/map/PlanParts'
import { Btn } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'
import { AVAILABLE_BUILDINGS, floorLabel, type Building, type Floor } from '@/lib/constants'
import { mappedFloors } from '@/lib/mapCoverage'
import { sfx } from '@/lib/redesign/sfx'
import { readMapView, writeMapView, type PlacedPin } from './mapViewMemory'
import type { RoundResult } from './useGameStore'

interface Props {
  onGuess: (x: number, y: number, floor: Floor, building: Building) => void
  hasGuessed: boolean
  result?: RoundResult | null
  className?: string
  /**
   * Scopes the remembered view (floor, pin, framing) to one round, so a map that unmounts mid-round comes back exactly as it was left while
   * a new round still starts on a clean plan. Leave it out and the map keeps nothing, which is what the answer maps want.
   */
  persistKey?: string
  /** The floor on screen, for a screen that drives it (1 to 5 hotkeys). Leave it out and the map keeps its own. `onFloorChange` fires either way. */
  floor?: Floor
  onFloorChange?: (floor: Floor) => void
  /** The building on screen, the same way. */
  building?: Building
  onBuildingChange?: (building: Building) => void
  /** `sheet`: the paper over the photo, opened by the parent. */
  presentation?: 'inline' | 'sheet'
  /** Sheet only: whether it is showing. The map stays mounted while closed. */
  open?: boolean
  /** Sheet only. Without it there is no way to close it: the result of a round. */
  onOpenChange?: (open: boolean) => void
  /** Zoom in, zoom out or all of it, from the parent's own keys. */
  viewCommand?: ViewCommand | null
  /** The map's own window key: Space sends the pin. A screen with a hotkey layer of its own turns it off and calls `onGuess` itself. */
  hotkeys?: boolean
  /** The pin as the player moves it, for a screen that shows it elsewhere. */
  onPinChange?: (pin: PlacedPin | null) => void
  /** Extra marks on the plan, under the pins (versus power-up hints). */
  planOverlay?: (api: PlanApi) => ReactNode
  /** Chips in the lower corner of the plan. */
  cornerExtra?: ReactNode
  /** Under the plan instead of the hint and "Zgadnij": what the round brought. */
  footer?: ReactNode
  /** The guess is on its way: the button waits. */
  busy?: boolean
}

/** After a round the plan is looked at for a moment, then it closes in on the real spot. */
const CLOSE_IN = { after: 450, most: 2.4 }
/** Names of rooms come up with the zoom, so the whole plan stays as clean as it is drawn. */
const NAMES_FROM = 1.6

const PIN = { w: 40, h: 38 }

/** The player's pin and the effect they wear on it, its tip at the middle of the bottom edge. */
function MyPin({ effect, drop }: { effect: string | null; drop: boolean }) {
  return (
    <span className="wp2-pin">
      <GuessPinDecor effect={effect} width={PIN.w} height={PIN.h} drop={drop} />
      <span className="ic ic-pin mpin" role="img" aria-label="Twoja pinezka" style={{ left: PIN.w / 2, top: PIN.h }} />
    </span>
  )
}

/** Dashed from the pin to the real spot. The turn means something, so it is a transform: "Wyprostowany układ" takes `rotate` away. */
function MissLine({ from, to }: { from: { left: number; top: number }; to: { left: number; top: number } }) {
  const [dx, dy] = [to.left - from.left, to.top - from.top]
  return <span aria-hidden className="mline" style={{ ...from, width: Math.hypot(dx, dy), transform: `rotate(${Math.atan2(dy, dx)}rad)` }} />
}

const inFrame = (p: PlanPoint, building: Building) => {
  const [x0, y0, x1, y1] = planFrame(building)
  return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1
}

/**
 * The guessing map: drop a pin, drag it to adjust, "Zgadnij". With a `result` it turns to the floor of the photo and shows the pin, the
 * real spot and the line between them. The plan, the view and the gestures are components/map/FloorPlanCanvas.
 */
export default function FloorPlanMap({
  onGuess,
  hasGuessed,
  result,
  className,
  persistKey,
  floor: floorProp,
  onFloorChange,
  building: buildingProp,
  onBuildingChange,
  presentation = 'inline',
  open = true,
  onOpenChange,
  viewCommand,
  hotkeys = true,
  onPinChange,
  planOverlay,
  cornerExtra,
  footer,
  busy = false,
}: Props) {
  const { phone } = useLayout()
  // Optional: this map is also drawn in answer views outside the app's provider.
  const pinEffect = useAppStateOptional()?.pinEffect ?? null

  const [restored] = useState(() => readMapView(persistKey))
  const [initialView] = useState<PlanView | null>(() => (restored?.fitted ? { zoom: restored.zoom, cx: restored.pan.x, cy: restored.pan.y } : null))
  const [view, setView] = useState<PlanView | null>(initialView)
  const [ownFloor, setOwnFloor] = useState<Floor>(restored?.floor ?? 1)
  const [ownBuilding, setOwnBuilding] = useState<Building>(restored?.building ?? 'WF-1')
  const [pin, setPin] = useState<PlacedPin | null>(restored?.pin ?? null)
  const floor = floorProp ?? ownFloor
  const building = buildingProp ?? ownBuilding

  function changeFloor(next: Floor) {
    setOwnFloor(next)
    onFloorChange?.(next)
  }

  function changeBuilding(next: Building) {
    setOwnBuilding(next)
    onBuildingChange?.(next)
    const floors = mappedFloors(next)
    if (!floors.includes(floor)) changeFloor(floors[floors.length - 1])
  }

  /* The answer turns the map to its own floor. State derived while rendering for the map's own floor; a parent that drives the floor hears
     about it from the effect below. */
  const [resultSeen, setResultSeen] = useState<RoundResult | null | undefined>(null)
  if (result !== resultSeen) {
    setResultSeen(result)
    if (result) {
      setOwnBuilding(result.correctBuilding)
      setOwnFloor(result.correctFloor as Floor)
    }
  }

  /* One line of commands for the plan: the parent's keys and, after a round, the closing in. */
  const [command, setCommand] = useState<ViewCommand | null>(null)
  const [asked, setAsked] = useState<number | null>(null)
  if (viewCommand && viewCommand.seq !== asked) {
    setAsked(viewCommand.seq)
    setCommand((c) => ({ ...viewCommand, seq: (c?.seq ?? 0) + 1 }))
  }

  const truth = result && result.correctBuilding === building && result.correctFloor === floor ? { x: result.correctX, y: result.correctY } : null
  // guessedFloor is -1 when nothing was sent (the clock ran out), so there is no pin.
  const guess = result && result.guessedFloor === floor && result.guessedBuilding === building ? { x: result.guessedX, y: result.guessedY } : null

  const turnTo = useEffectEvent((r: RoundResult) => {
    if (buildingProp !== undefined && buildingProp !== r.correctBuilding) onBuildingChange?.(r.correctBuilding)
    if (floorProp !== undefined && floorProp !== r.correctFloor) onFloorChange?.(r.correctFloor as Floor)
  })
  const closeIn = useEffectEvent((r: RoundResult) => {
    const points = [{ x: r.correctX, y: r.correctY }]
    if (r.guessedFloor === r.correctFloor && r.guessedBuilding === r.correctBuilding) points.push({ x: r.guessedX, y: r.guessedY })
    setCommand((c) => ({ type: 'fit', points, most: CLOSE_IN.most, seq: (c?.seq ?? 0) + 1 }))
  })
  useEffect(() => {
    if (!result) return
    turnTo(result)
    const later = window.setTimeout(() => closeIn(result), CLOSE_IN.after)
    return () => window.clearTimeout(later)
  }, [result])

  /* Park the view so the next mount can pick it up. Never an answer map: the next round would open on this one's answer. */
  useEffect(() => {
    if (!persistKey || result) return
    writeMapView(persistKey, { building, floor, pin, zoom: view?.zoom ?? 1, pan: { x: view?.cx ?? 0, y: view?.cy ?? 0 }, fitted: Boolean(view) })
  }, [persistKey, result, building, floor, pin, view])

  const notifyPin = useEffectEvent((p: PlacedPin | null) => onPinChange?.(p))
  useEffect(() => {
    notifyPin(pin)
  }, [pin])

  const canPlace = !hasGuessed && !result && !busy
  const pinHere = !!pin && pin.floor === floor && pin.building === building

  function drop(p: PlanPoint) {
    if (!canPlace || !inFrame(p, building)) return
    // The pin belongs to the floor it was dropped on, whatever floor is looked at later.
    setPin((was) => ({ ...p, floor, building, seq: (was?.seq ?? 0) + 1 }))
    sfx.play('pin')
  }

  function send() {
    if (canPlace && pin) onGuess(pin.x, pin.y, pin.floor, pin.building)
  }

  const listening = hotkeys && canPlace && (presentation === 'inline' || open)
  const onSpace = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== ' ' || e.ctrlKey || e.metaKey || e.altKey || !pin) return
    const el = document.activeElement
    if (el instanceof HTMLElement && (el.isContentEditable || el.closest('input, textarea, select, button, a[href]'))) return
    e.preventDefault()
    send()
  })
  useEffect(() => {
    if (!listening) return
    const key = (e: KeyboardEvent) => onSpace(e)
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [listening])

  const hint = pinHere
    ? 'Pinezka stoi. Możesz ją jeszcze przestawić.'
    : pin
      ? `Pinezka stoi na ${floorLabel(pin.building, pin.floor)}.`
      : building === 'WF-2'
        ? 'WF-1 to parter z szatniami, WF-2 to sala. Kliknij, gdzie zrobiono zdjęcie.'
        : `Wybierz ${AVAILABLE_BUILDINGS.length > 1 ? 'budynek, ' : ''}piętro i kliknij na planie, gdzie zrobiono zdjęcie.`

  return (
    <FloorPlanCanvas
      building={building}
      buildings={AVAILABLE_BUILDINGS}
      buildingMark={pin && !result ? pin.building : null}
      onBuildingChange={changeBuilding}
      floor={floor}
      onFloorChange={changeFloor}
      floorMarks={result ? (result.guessedBuilding === building && result.guessedFloor > 0 ? [result.guessedFloor as Floor] : []) : pin?.building === building ? [pin.floor] : []}
      floorHit={result && result.correctBuilding === building ? (result.correctFloor as Floor) : null}
      maxZoom={6}
      initialView={initialView}
      onViewChange={persistKey ? setView : undefined}
      viewCommand={command}
      labelsFrom={NAMES_FROM}
      scaleBar={false}
      label={canPlace ? `${planName(building, floor)}. Kliknij, żeby postawić pinezkę. Strzałki przesuwają plan, Enter stawia pinezkę na środku.` : planName(building, floor)}
      cursor={canPlace ? 'crosshair' : 'grab'}
      onTap={canPlace ? drop : undefined}
      pin={result ? guess : pinHere ? pin : null}
      pinContent={<MyPin key={pin?.seq ?? 0} effect={pinEffect} drop={!result} />}
      onPinDrag={canPlace ? (p, phase) => {
        if (!inFrame(p, building)) return
        setPin((was) => was && { ...was, ...p })
        if (phase === 'end') sfx.play('pin')
      } : undefined}
      overlay={(api) => {
        const [g, t] = [guess && api.toScreen(guess.x, guess.y), truth && api.toScreen(truth.x, truth.y)]
        return (
          <>
            {planOverlay?.(api)}
            {g && t && <MissLine from={g} to={t} />}
            {t && <span className="ic i-target mtrue" role="img" aria-label="Tu zrobiono zdjęcie" style={t} />}
          </>
        )
      }}
      corner={cornerExtra}
      footer={footer ?? (!hasGuessed && !result && (
        <div className="mapfoot">
          <p className="gg-grow" role="status">{hint}</p>
          <Btn off={!pin || busy} aria-busy={busy || undefined} onClick={send}>Zgadnij{!phone && <span aria-hidden className="kc wp2-kc">SPACJA</span>}</Btn>
        </div>
      ))}
      presentation={presentation}
      open={open}
      onOpenChange={onOpenChange}
      className={className}
    />
  )
}
