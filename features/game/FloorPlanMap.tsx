'use client'

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { ggArt } from '@/lib/ggAssets'
import { GuessPinDecor } from '@/components/guessPins'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'
import FloorPlanCanvas, { type PlanApi, type PlanView, type ViewCommand } from '@/components/map/FloorPlanCanvas'
import {
  AVAILABLE_BUILDINGS,
  BUILDING_LABELS,
  floorLabel,
  type Floor,
  type Building,
} from '@/lib/constants'
import { readMapView, writeMapView, type PlacedPin } from './mapViewMemory'
import type { RoundResult } from './useGameStore'

interface Props {
  onGuess: (x: number, y: number, floor: Floor, building: Building) => void
  hasGuessed: boolean
  result?: RoundResult | null
  className?: string
  /**
   * Scopes the remembered view (floor, pin, framing) to one round, so closing
   * and reopening the drawer mid-round lands the player exactly where they
   * left off while a new round still starts on a clean plan. Leave it out and
   * the map keeps nothing, which is what the answer maps want.
   */
  persistKey?: string
  /**
   * The floor on screen, for a screen that drives it (1 to 5 hotkeys). Leave
   * it out and the map keeps its own. `onFloorChange` fires either way.
   */
  floor?: Floor
  onFloorChange?: (floor: Floor) => void
  /** `sheet`: full height on a phone, a drawer from `sm`, opened by the parent. */
  presentation?: 'inline' | 'sheet'
  /** Sheet only: whether it is showing. The map stays mounted while closed. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Zoom in, zoom out or fit, from the parent's own keys or buttons. */
  viewCommand?: ViewCommand | null
  /**
   * The map's own window key: Space submits the pin. On by default; a screen
   * with its own hotkey layer turns it off and calls `onGuess` itself.
   */
  hotkeys?: boolean
  /** The pin as the player moves it, for a screen that shows it elsewhere. */
  onPinChange?: (pin: PlacedPin | null) => void
  /** Extra marks on the plan, under the pins (versus power-up hints). */
  planOverlay?: (api: PlanApi) => ReactNode
  /** Extra chips in the map's top corner, after its own. */
  cornerExtra?: ReactNode
}

// ── Die-cut map pins ──────────────────────────────────────────────────────────

/**
 * The player's pin: the design's `pin-you` cut-out, dropped into place.
 *
 * `effect` is the equipped guess-pin cosmetic (components/guessPins.tsx). Its
 * decor is a sibling rendered BEFORE the image so it stacks behind: the tip
 * marks the guessed coordinate and nothing may cover it. The decor anchors
 * itself to (width / 2, height) of this box, which is that tip, because the
 * wrapper around this component is translated `-50%, -100%`.
 */
function GuessPin({ drop = false, effect = null }: { drop?: boolean; effect?: string | null }) {
  return (
    <>
      <GuessPinDecor effect={effect} width={36} height={46} drop={drop} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={ggArt('pinYou')}
        alt=""
        aria-hidden
        draggable={false}
        width={36}
        height={46}
        className="relative block w-9 max-w-none select-none object-contain"
        style={{
          filter: 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.45))',
          animation: drop ? 'ggpindrop 0.35s ease-out both' : undefined,
        }}
      />
    </>
  )
}

/** The answer pin: `pin-target`, a size up so it reads as the destination. */
function CorrectPin() {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={ggArt('pinTarget')}
      alt=""
      aria-hidden
      draggable={false}
      width={40}
      height={50}
      className="block w-10 max-w-none select-none object-contain"
      style={{ filter: 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.45))' }}
    />
  )
}

/** Sonar ring under a freshly dropped pin. */
function PulseRing({ color = 'var(--gg-pink)', delay = 0 }: { color?: string; delay?: number }) {
  return (
    <div className="pointer-events-none absolute" style={{ top: '-8px', left: '-10px', width: '56px', height: '56px' }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          border: `3px solid ${color}`,
          animation: `ggring 1.6s ease-out ${delay}s infinite`,
        }}
      />
    </div>
  )
}

/** Mono label pinned under a map pin: TY / CEL in the design. */
function PinLabel({ tone, children }: { tone: 'you' | 'target'; children: React.ReactNode }) {
  return (
    <span
      className={`inline-block border-2 border-[var(--gg-edge)] px-[7px] py-[2px] font-mono text-[11px] font-bold tracking-[1px] ${
        tone === 'you' ? 'bg-[rgb(11_7_19_/_0.85)] text-white' : 'bg-[var(--gg-lime)] text-[#141118]'
      }`}
    >
      {children}
    </span>
  )
}

const CHIP =
  'inline-block border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.8)] px-2 py-[3px] font-mono text-[11px] font-bold tracking-[1px]'

// ── Tab chrome (only when more than one building is playable) ────────────────

const TAB_BASE =
  'shrink-0 min-h-11 cursor-pointer px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-colors'
const TAB_OFF =
  'border-2 border-dashed border-[var(--gg-sketch)] bg-transparent text-[var(--gg-muted)] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]'
const TAB_ON =
  'border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_3px_0_var(--gg-shadow)] -rotate-[1.5deg]'

// ── Main map component ────────────────────────────────────────────────────────

/**
 * The guessing map: drop a pin, drag it to adjust, confirm. In result mode
 * (`result`) it shows the guess, the answer and the line between them on the
 * answer's floor. A thin wrapper over components/map/FloorPlanCanvas, which
 * owns the plan, the view and the gestures.
 */
export default function FloorPlanMap({
  onGuess,
  hasGuessed,
  result,
  className = '',
  persistKey,
  floor: floorProp,
  onFloorChange,
  presentation = 'inline',
  open = true,
  onOpenChange,
  viewCommand,
  hotkeys = true,
  onPinChange,
  planOverlay,
  cornerExtra,
}: Props) {
  /* The equipped guess-pin cosmetic. Optional, because this map also renders
     in answer views that sit outside the (app) layout's provider. Every pin
     effect brings its own ground treatment, so the default `PulseRing` stands
     down for an equipped pin rather than stacking a second ring under it. */
  const pinEffect = useAppStateOptional()?.pinEffect ?? null

  // Read once, on mount: the drawer that owns this map may unmount when it is
  // closed, so this is everything the player had set up before that happened.
  // `pan` holds the plan point in the middle of the view (see PlanView).
  const [restored] = useState(() => readMapView(persistKey))
  const [initialView] = useState<PlanView | null>(() =>
    restored?.fitted ? { zoom: restored.zoom, cx: restored.pan.x, cy: restored.pan.y } : null,
  )

  const [ownFloor, setOwnFloor] = useState<Floor>(restored?.floor ?? 1)
  const [building, setBuilding] = useState<Building>(restored?.building ?? 'WF-1')
  const [guessPin, setGuessPin] = useState<PlacedPin | null>(restored?.pin ?? null)
  const floor = floorProp ?? ownFloor
  const viewRef = useRef<PlanView | null>(initialView)

  function changeFloor(next: Floor) {
    setOwnFloor(next)
    onFloorChange?.(next)
  }

  /* An answer map turns to the answer's sheet when the result arrives.
     Derived state during render for the map's own floor; a parent that
     drives the floor hears about it from the effect below. */
  const [resultSeen, setResultSeen] = useState<RoundResult | null | undefined>(null)
  if (result !== resultSeen) {
    setResultSeen(result)
    if (result) {
      setBuilding((result.correctBuilding ?? 'WF-1') as Building)
      setOwnFloor(result.correctFloor as Floor)
    }
  }
  const announceResultFloor = useEffectEvent((f: Floor) => {
    if (floorProp !== undefined && floorProp !== f) onFloorChange?.(f)
  })
  useEffect(() => {
    if (result) announceResultFloor(result.correctFloor as Floor)
  }, [result])

  /**
   * Park the view so the next mount can pick it up. Answer maps are skipped on
   * purpose: they jump to the correct floor by themselves, and remembering
   * that would hand the next round its own answer.
   */
  const persist = useEffectEvent(() => {
    if (!persistKey || result) return
    const v = viewRef.current
    writeMapView(persistKey, {
      building,
      floor,
      pin: guessPin,
      zoom: v?.zoom ?? 1,
      pan: { x: v?.cx ?? 0, y: v?.cy ?? 0 },
      fitted: Boolean(v),
    })
  })
  useEffect(() => {
    persist()
  }, [persistKey, result, building, floor, guessPin])

  const notifyPin = useEffectEvent((pin: PlacedPin | null) => onPinChange?.(pin))
  useEffect(() => {
    notifyPin(guessPin)
  }, [guessPin])

  // ── Space bar submits the guess ────────────────────────────────────────────

  const listening = hotkeys && !hasGuessed && !result && (presentation === 'inline' || open)
  useEffect(() => {
    if (!listening) return
    const handler = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.ctrlKey || e.metaKey || e.altKey || !guessPin) return
      const el = document.activeElement as HTMLElement | null
      const tag = el?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || el?.isContentEditable) return
      e.preventDefault()
      onGuess(guessPin.x, guessPin.y, guessPin.floor, guessPin.building)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [listening, guessPin, onGuess])

  // ── Pins ───────────────────────────────────────────────────────────────────

  const canPlace = !hasGuessed && !result
  const pinOnThisSheet = !!guessPin && guessPin.floor === floor && guessPin.building === building
  const showGuessPin = !result && pinOnThisSheet
  const correctHere = !!result && result.correctFloor === floor && (result.correctBuilding ?? 'WF-1') === building
  // guessedFloor is -1 when there was no guess (the daily puzzle), so no pin.
  const guessHere = !!result && result.guessedFloor === floor && (result.guessedBuilding ?? 'WF-1') === building
  // An answer map only offers the floors that hold a pin: the answer's, and
  // the guess's when it is another floor of the same building. One floor
  // means no floor column at all, which keeps a small answer map readable.
  const resultFloors: Floor[] | undefined = result
    ? [...new Set([result.correctFloor, result.guessedFloor])].filter(
        (f): f is Floor => f >= 1 && (f === result.correctFloor || (result.guessedBuilding ?? 'WF-1') === (result.correctBuilding ?? 'WF-1')),
      )
    : undefined

  const corner = (
    <>
      {result && (
        <span className="-rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-2.5 py-[3px] font-mono text-[11px] font-bold tracking-[2px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
          Mapa wyniku · {floorLabel(building, floor)}
        </span>
      )}
      {canPlace && !guessPin && <span className={`${CHIP} text-white`}>Dotknij planu, aby postawić pinezkę</span>}
      {/* The pin stays on its own sheet, so say where it went; otherwise a
          player browsing another floor just sees it vanish. */}
      {canPlace && guessPin && !pinOnThisSheet && (
        <span className={`${CHIP} text-[var(--gg-yellow)]`}>
          Twoja pinezka: {guessPin.building !== building ? `${BUILDING_LABELS[guessPin.building]} · ` : ''}
          {floorLabel(guessPin.building, guessPin.floor)}
        </span>
      )}
      {canPlace && guessPin && pinOnThisSheet && (
        <span className={`${CHIP} text-white`}>Przeciągnij pinezkę, aby poprawić</span>
      )}
      {cornerExtra}
    </>
  )

  const footer = !hasGuessed && (
    <div className="shrink-0 border-t-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3">
      <button
        type="button"
        disabled={!guessPin}
        onClick={() => guessPin && onGuess(guessPin.x, guessPin.y, guessPin.floor, guessPin.building)}
        className="gg-submit min-h-11 py-3 text-base"
      >
        {guessPin ? 'Zgadnij' : 'Kliknij na mapie'}
      </button>
      {hotkeys && (
        <p className="mt-2 mb-0 text-center font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)] [@media(pointer:coarse)]:hidden">
          Spacja: zatwierdź pinezkę
        </p>
      )}
    </div>
  )

  const canvas = (
    <FloorPlanCanvas
      building={building}
      floor={floor}
      onFloorChange={changeFloor}
      floorMarks={guessPin && !result && guessPin.building === building ? [guessPin.floor] : []}
      floorChoices={resultFloors}
      // The legend helps while placing a pin; on an answer map it only
      // covers part of a small plan. So do the zoom buttons: their column
      // sits on the plan's right edge, where the answer pin can be. Pinch,
      // the wheel and the + - 0 keys still zoom an answer map.
      legend={!result}
      zoomControls={!result}
      initialView={initialView}
      onViewChange={(v) => {
        viewRef.current = v
        if (persistKey && !result) {
          writeMapView(persistKey, {
            building,
            floor,
            pin: guessPin,
            zoom: v.zoom,
            pan: { x: v.cx, y: v.cy },
            fitted: true,
          })
        }
      }}
      viewCommand={viewCommand}
      cursor={canPlace ? 'crosshair' : 'grab'}
      onTap={(p) => {
        if (!canPlace) return
        // The pin belongs to the sheet it was dropped on, not to whichever
        // sheet is on screen later; that is what keeps it on P1 when the
        // player flicks up to P2 to check something.
        setGuessPin({ x: p.x, y: p.y, floor, building, seq: Date.now() })
      }}
      pin={showGuessPin && guessPin ? guessPin : null}
      pinContent={
        guessPin && (
          <>
            {!pinEffect && <PulseRing />}
            <GuessPin key={guessPin.seq} drop effect={pinEffect} />
          </>
        )
      }
      onPinDrag={canPlace ? (p) => setGuessPin((g) => (g ? { ...g, x: p.x, y: p.y } : g)) : undefined}
      overlay={(api) => {
        const g = guessHere && result ? api.toScreen(result.guessedX, result.guessedY) : null
        const c = correctHere && result ? api.toScreen(result.correctX, result.correctY) : null
        return (
          <>
            {planOverlay?.(api)}
            {/* Dashed distance line, under both pins. */}
            {g && c && (
              <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width={1} height={1} style={{ zIndex: 15 }}>
                <line x1={g.left} y1={g.top} x2={c.left} y2={c.top} stroke="#FF3D9A" strokeWidth="3" strokeDasharray="9,7" />
              </svg>
            )}
            {/* The result's guess pin. The wrapper is translated so its BOTTOM
                edge lands on the coordinate, i.e. the pin tip marks the exact
                spot; the caption hangs out of the box (`top-full`) so it does
                not push the tip off the dashed line. */}
            {g && result && (
              <div className="pointer-events-none absolute" style={{ left: g.left, top: g.top, transform: 'translate(-50%, -100%)', zIndex: 20 }}>
                {/* A badly missed guess wobbles once. One shot, not a loop. */}
                <span style={{ display: 'block', animation: result.score < 100 ? 'ggshake 0.4s ease-out' : undefined }}>
                  <GuessPin effect={pinEffect} />
                </span>
                <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap">
                  <PinLabel tone="you">Ty</PinLabel>
                </span>
              </div>
            )}
            {c && result && (
              <div className="pointer-events-none absolute" style={{ left: c.left, top: c.top, transform: 'translate(-50%, -100%)', zIndex: 21 }}>
                {/* A great round gets a lime sonar on the answer, so the map
                    itself reacts instead of only the score card. */}
                {result.score >= 400 && (
                  <>
                    <PulseRing color="var(--gg-lime)" />
                    <PulseRing color="var(--gg-yellow)" delay={0.55} />
                  </>
                )}
                <CorrectPin />
                <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap">
                  <PinLabel tone="target">Cel</PinLabel>
                </span>
              </div>
            )}
          </>
        )
      }}
      corner={corner}
      footer={footer}
      unavailable={
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggArt('blobGhost')} alt="" aria-hidden draggable={false} width={62} height={62} className="w-[62px] select-none object-contain opacity-70" />
          <p className="m-0 font-hand text-[20px] text-[var(--gg-muted)]">Mapa niedostępna</p>
          <span className="gg-meta">Będzie w następnej aktualizacji</span>
        </>
      }
      presentation={presentation}
      open={open}
      onOpenChange={onOpenChange}
      sheetTitle={result ? 'Mapa wyniku' : 'Mapa'}
      className={presentation === 'sheet' ? className : 'min-h-0 flex-1'}
    />
  )

  if (presentation === 'sheet') return canvas

  return (
    <div className={`flex select-none flex-col overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] ${className}`}>
      {AVAILABLE_BUILDINGS.length > 1 && (
        <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-2">
          {AVAILABLE_BUILDINGS.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => { setBuilding(b); changeFloor(1) }}
              aria-pressed={building === b}
              className={`${TAB_BASE} ${building === b ? TAB_ON : TAB_OFF}`}
            >
              {BUILDING_LABELS[b]}
            </button>
          ))}
        </div>
      )}
      {canvas}
    </div>
  )
}
