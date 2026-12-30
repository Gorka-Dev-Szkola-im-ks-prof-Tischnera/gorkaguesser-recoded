'use client'

import './floorPlan.css'

import { useEffect, useEffectEvent, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { FLOOR_MAP_IMAGES, MAP_PIXELS_PER_METER, MAP_SIZE_PX, floorLabel, type Building, type Floor } from '@/lib/constants'
import { FLOOR_PLAN_SVG_ENABLED, floorPlanMeta, floorPlanPngSrc, floorPlanSvgSrc, type PlanBox } from '@/lib/floorPlanMeta'
import { useLayout } from '@/components/redesign/useLayout'
import { BuildingTabs, FloorTabs, PlanHead, PlanLegend, PlanMini, ZoomButtons, planName, type PlanZoom } from '@/components/redesign/map/PlanParts'
import { PlanSheet } from '@/components/redesign/map/PlanSheet'
import { CORNER } from './planPointer'
import { scopePlanMarkup, usePlanSvg } from './planSvgStore'
import { ZOOM_STEP, fitScale, planFrame, type PlanPoint, type PlanView, type ViewCommand } from './planView'
import { usePlanView, type PressHandler } from './usePlanView'

export type { PlanPoint, PlanView, ViewCommand } from './planView'
export type { PressHandler } from './usePlanView'
export type { PlanZoom } from '@/components/redesign/map/PlanParts'

/**
 * The one floor plan of the game: guessing, answers, Eksploruj, the puzzle, the admin's tools. Everything the props take or hand back is
 * in the 2000 x 2000 space of the sheets, which is also the viewBox of the drawings, so the view only changes what is seen and never the
 * numbers.
 *
 * The drawing (public/maps/clean) is fetched once and inlined, so high contrast can recolour it (floorPlan.css). With
 * NEXT_PUBLIC_MAP_SVG=off, for a floor without a drawing, or when it fails to load, the PNG sheet lies in the same place. Pins, names and
 * controls are HTML over it and keep their size while the plan grows.
 *
 * Drag, pinch, wheel and double tap: usePlanView. With the plan focused, arrows pan, + and - zoom, 0 shows all of it, 1 to 5 pick a floor
 * and Enter taps the middle (a pin without a pointer). A parent drives it with plain props: `floor`, `open`, `viewCommand`.
 *
 * The root carries `gg` and `ph` or `dt`, so the new look works on any page. Around the plan it draws a head with the floors and the zoom
 * buttons and a row with the legend; `head`, `legend` and `footer` replace them.
 */

/** What an overlay render prop gets: how to place things on the plan. */
export interface PlanApi {
  building: Building
  floor: Floor
  view: PlanView
  /** Screen pixels per plan pixel right now. */
  k: number
  size: { w: number; h: number }
  /** Plan point to window pixels (for `left` / `top`). */
  toScreen: (x: number, y: number) => { left: number; top: number }
  /** Window pixels to a plan point. */
  toPlan: (sx: number, sy: number) => PlanPoint
}

export interface FloorPlanCanvasProps {
  building: Building
  /** Shows the buildings in the head. One building is only named there. */
  onBuildingChange?: (building: Building) => void
  buildings?: readonly Building[]
  /** The building your pin is in, marked with a dot while another one is on screen. */
  buildingMark?: Building | null
  floor: Floor
  /** Shows the floors in the head. Without it the floor is fixed by the parent. */
  onFloorChange?: (floor: Floor) => void
  /** Floors marked with a dot on their button (the floor your pin is on). */
  floorMarks?: readonly Floor[]
  /** Read out after a marked floor's name. Defaults to the game's ", tu jest twoja pinezka". */
  floorMarkLabel?: string
  /** The floor of the photo, underlined once the round is over. */
  floorHit?: Floor | null
  /** Only these floors get a button (and a number key). Defaults to every floor of the building. */
  floorChoices?: readonly Floor[]
  /** The part of the sheet to fit at zoom 1. Defaults to the building. */
  frame?: PlanBox
  /** The closest zoom. Defaults to six times, or as close as four screen pixels per plan pixel in a small window. */
  maxZoom?: number
  /** Where to start. Later changes are ignored; use `viewCommand` to move. */
  initialView?: PlanView | null
  /** Every change of view, for a parent that remembers it. */
  onViewChange?: (view: PlanView) => void
  viewCommand?: ViewCommand | null
  /** A clean tap on the plan (not a drag, not a double tap), in plan px. */
  onTap?: (point: PlanPoint, info: { target: HTMLElement }) => void
  /** Lets the parent claim a press before it becomes a pan: return a handler to receive the drag (moving something, drawing a box), or nothing to let the plan pan. */
  onPressStart?: (info: { plan: PlanPoint; target: HTMLElement }) => PressHandler | null | undefined
  /** A pin drawn on the plan, its tip at this point. Only pass it for this floor. */
  pin?: PlanPoint | null
  /** The pin art, its tip at the middle of the bottom edge. */
  pinContent?: ReactNode
  /** Makes the pin draggable. `end` fires once, when it is let go. */
  onPinDrag?: (point: PlanPoint, phase: 'move' | 'end') => void
  /** Anything else on the plan. Absolutely positioned children of the overlay layer. */
  overlay?: (api: PlanApi) => ReactNode
  /** Chips stacked in the bottom-left corner of the plan. */
  corner?: ReactNode
  /** The strip over the plan instead of the default one; null for none. */
  head?: ReactNode | ((zoom: PlanZoom) => ReactNode)
  /** Under the plan: the confirm bar. */
  footer?: ReactNode
  legend?: boolean
  /** Names of rooms, once a room is wide enough for them. */
  labels?: boolean
  /** The zoom from which the names show. */
  labelsFrom?: number
  /** `inside` keeps the buttons on the plan on a computer too, for a plan without a head. */
  zoomControls?: boolean | 'inside'
  scaleBar?: boolean
  /** Cursor over the plan while nothing is being dragged. */
  cursor?: string
  /** Shown when neither the drawing nor the PNG can be shown. */
  unavailable?: ReactNode
  /** Accessible name of the plan. */
  label?: string
  /** `sheet`: the paper of a round, over the photo. Put it in a Screen. */
  presentation?: 'inline' | 'sheet'
  /** Sheet only. It stays in the page while closed, so nothing is lost. */
  open?: boolean
  /** Sheet only. Without it the sheet cannot be closed. */
  onOpenChange?: (open: boolean) => void
  sheetTitle?: string
  className?: string
  viewportClassName?: string
}

const MOST = 6
/** In a small window six times is not close enough to work on the plan. */
const MOST_SCREEN_PER_PLAN = 4
const NICE_DISTS_M = [0.5, 1, 2, 5, 10, 20, 50]
/** A name shows once its room is this many px wide. */
const NAME_PX = 44
/** Kinds that have a name of their own on the plan. Generic ones are left to the legend. */
const NAMED_KINDS = new Set(['wc', 'klatka'])

const floorsOf = (building: Building) => (Object.keys(FLOOR_MAP_IMAGES[building]).map(Number) as Floor[]).sort((a, b) => a - b)

export default function FloorPlanCanvas({
  building,
  onBuildingChange,
  buildings = [],
  buildingMark = null,
  floor,
  onFloorChange,
  floorMarks = [],
  floorMarkLabel,
  floorHit = null,
  floorChoices,
  frame: frameProp,
  maxZoom,
  initialView = null,
  onViewChange,
  viewCommand = null,
  onTap,
  onPressStart,
  pin = null,
  pinContent,
  onPinDrag,
  overlay,
  corner,
  head,
  footer,
  legend = true,
  labels = true,
  labelsFrom = 1,
  zoomControls = true,
  scaleBar = true,
  cursor = 'grab',
  unavailable = 'Nie ma planu tego piętra.',
  label,
  presentation = 'inline',
  open = true,
  onOpenChange,
  sheetTitle = 'Mapa szkoły',
  className = '',
  viewportClassName = '',
}: FloorPlanCanvasProps) {
  const root = useRef<HTMLDivElement>(null)
  const { phone } = useLayout()
  const scope = `fp${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [failedPng, setFailedPng] = useState<string | null>(null)

  /* A closed sheet measures nothing; the last size is kept, so it opens with the plan already on it. */
  useEffect(() => {
    const el = root.current
    if (!el) return
    const watch = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect
      if (w > 0 && h > 0) setSize((s) => (s.w === w && s.h === h ? s : { w, h }))
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  const measured = size.w > 0
  const frame = frameProp ?? planFrame(building)
  const fit = fitScale({ ...size, frame, max: 1 })
  const win = { ...size, frame, max: maxZoom ?? Math.max(MOST, fit > 0 ? MOST_SCREEN_PER_PLAN / fit : MOST) }

  const floors = floorsOf(building).filter((f) => !floorChoices || floorChoices.includes(f))
  const pickFloor = floors.length > 1 ? onFloorChange : undefined
  const { view, dragging, fresh, zoomBy, showAll, handlers } = usePlanView({
    root,
    win,
    measured,
    initial: initialView,
    command: viewCommand,
    pin,
    onTap,
    onPressStart,
    onPinDrag,
    onKey: (key) => {
      const f = floors.find((n) => String(n) === key)
      if (f) pickFloor?.(f)
      return Boolean(f && pickFloor)
    },
  })
  const k = fit * view.zoom
  const [ox, oy] = [size.w / 2 - view.cx * k, size.h / 2 - view.cy * k]
  const toScreen = (x: number, y: number) => ({ left: x * k + ox, top: y * k + oy })
  const toPlan = (sx: number, sy: number) => ({ x: (sx - ox) / k, y: (sy - oy) / k })

  const tell = useEffectEvent((v: PlanView) => onViewChange?.(v))
  const { zoom: z, cx, cy } = view
  useEffect(() => {
    if (measured) tell({ zoom: z, cx, cy })
  }, [measured, z, cx, cy])

  /* ---------------------------------------------------------------- the drawing */

  const svgSrc = FLOOR_PLAN_SVG_ENABLED ? floorPlanSvgSrc(building, floor) : null
  const others = FLOOR_PLAN_SVG_ENABLED ? floors.map((f) => floorPlanSvgSrc(building, f)).filter((s): s is string => Boolean(s) && s !== svgSrc) : []
  const svg = usePlanSvg(svgSrc, others)
  const pngSrc = floorPlanPngSrc(building, floor)
  const markup = svg.status === 'ready' ? svg.markup : null
  const scoped = useMemo(() => (markup ? { __html: scopePlanMarkup(markup, scope) } : null), [markup, scope])
  const mode: 'svg' | 'png' | 'loading' | 'none' = scoped ? 'svg' : svg.status === 'loading' ? 'loading' : pngSrc && failedPng !== pngSrc ? 'png' : 'none'

  const names = labels && view.zoom >= labelsFrom && mode !== 'none'
    ? (floorPlanMeta(building, floor)?.rooms ?? []).filter((r) => (r.named || NAMED_KINDS.has(r.kind)) && Math.sqrt(r.area) * k >= NAME_PX)
    : []

  /* ---------------------------------------------------------------- around it */

  const shownZoom = Math.round(view.zoom * 10) / 10
  const zoom: PlanZoom = {
    zoom: view.zoom,
    atMin: shownZoom <= 1,
    atMax: shownZoom >= Math.round(win.max * 10) / 10,
    closer: () => zoomBy(ZOOM_STEP),
    further: () => zoomBy(1 / ZOOM_STEP),
    all: showAll,
  }
  const inside = zoomControls === 'inside' || (zoomControls && phone)
  const close = presentation === 'sheet' && onOpenChange ? () => onOpenChange(false) : undefined
  const tabs = onBuildingChange && buildings.length > 0
    ? <BuildingTabs buildings={buildings} building={building} pinned={buildingMark} onPick={onBuildingChange} />
    : null
  const hasHead = Boolean(tabs || pickFloor || close || (zoomControls && !inside))
  const strip = head === undefined
    ? hasHead && (
      <PlanHead
        phone={phone}
        buildings={tabs}
        floors={pickFloor && <FloorTabs building={building} floors={floors} floor={floor} marks={floorMarks} markLabel={floorMarkLabel} hit={floorHit} onPick={pickFloor} />}
        zoom={zoomControls && !inside && <ZoomButtons zoom={zoom} />}
        onClose={close}
      />
    )
    : typeof head === 'function' ? head(zoom) : head
  const hint = zoomControls && fresh && !phone ? 'Kółko: przybliż' : null

  const api: PlanApi = { building, floor, view, k, size, toScreen, toPlan }
  const tip = pin ? toScreen(pin.x, pin.y) : null

  const body = (
    <>
      {strip}
      <div
        ref={root}
        role="application"
        aria-roledescription="mapa"
        aria-label={label ?? `${planName(building, floor)}. Strzałki przesuwają, plus i minus przybliżają${onTap ? ', Enter stawia punkt na środku' : ''}.`}
        tabIndex={0}
        {...handlers}
        className={`planw zw fp-view ${viewportClassName}`}
        style={{ cursor: dragging ? 'grabbing' : cursor }}
      >
        <i {...{ [CORNER.a]: '' }} style={{ left: 0, top: 0 }} />
        <i {...{ [CORNER.b]: '' }} style={{ left: '100%', top: 0 }} />
        <i {...{ [CORNER.c]: '' }} style={{ left: 0, top: '100%' }} />

        {measured && (
          <svg aria-hidden className="fp-plan" width={size.w} height={size.h}>
            <g className="fp-plan-layer" style={{ transform: `translate(${ox}px, ${oy}px) scale(${k})` }}>
              {mode === 'svg' && scoped && <g key={svgSrc} className="fp-in" dangerouslySetInnerHTML={scoped} />}
              {mode === 'png' && pngSrc && (
                <image key={pngSrc} className="fp-in fp-plan-png" href={pngSrc} width={MAP_SIZE_PX} height={MAP_SIZE_PX} preserveAspectRatio="none" onError={() => setFailedPng(pngSrc)} />
              )}
            </g>
          </svg>
        )}
        {mode === 'loading' && <span className="fp-note">Ładuję plan</span>}
        {mode === 'none' && <div className="fp-note">{unavailable}</div>}

        {measured && (
          <div className="fp-overlay">
            {names.map((r) => <span key={r.id} aria-hidden className="fp-label" style={toScreen(r.anchor[0], r.anchor[1])}>{r.name}</span>)}
            {overlay?.(api)}
            {tip && (
              <div data-fp-pin className="fp-pin" style={{ ...tip, pointerEvents: onPinDrag ? 'auto' : 'none', cursor: onPinDrag && !dragging ? 'grab' : undefined }}>
                {pinContent}
                {/* a thumb-sized grip around the art */}
                {onPinDrag && <span aria-hidden className="fp-grip" />}
              </div>
            )}
          </div>
        )}
        {onTap && <span aria-hidden className="fp-cross" />}

        {zoomControls && shownZoom > 1.25 && <PlanMini building={building} floor={floor} view={view} win={win} onClick={showAll} />}
        {(corner || (scaleBar && measured && mode !== 'none') || (inside && fresh && phone)) && (
          <div className="fp-corner">
            {corner}
            {scaleBar && measured && mode !== 'none' && <ScaleBar k={k} />}
            {inside && fresh && phone && <span className="zhint" aria-hidden>Dwa palce: przybliż</span>}
          </div>
        )}
        {inside && <ZoomButtons zoom={zoom} />}
      </div>
      {legend && mode !== 'none' && <PlanLegend building={building} floor={floor} hint={hint} />}
      {footer}
    </>
  )

  const look = `gg fp-root ${phone ? 'ph' : 'dt'}`
  if (presentation === 'sheet') {
    return (
      <div className={`${look} fp-over`}>
        <PlanSheet open={open} onClose={close} label={`${sheetTitle}, ${floorLabel(building, floor)}`} phone={phone} focusRef={root} className={className}>{body}</PlanSheet>
      </div>
    )
  }
  return <div className={`${look} ${className}`}>{body}</div>
}

function ScaleBar({ k }: { k: number }) {
  const metre = MAP_PIXELS_PER_METER * k
  const metres = NICE_DISTS_M.filter((d) => d * metre <= 110).pop() ?? NICE_DISTS_M[0]
  return <span aria-hidden className="fp-scale"><b>{metres < 1 ? `${metres * 100} cm` : `${metres} m`}</b><i style={{ width: metres * metre }} /></span>
}
