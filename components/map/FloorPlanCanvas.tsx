'use client'

import './floorPlan.css'

import {
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Minus, Plus, Maximize2, X } from 'lucide-react'
import {
  BUILDING_LABELS,
  FLOOR_MAP_IMAGES,
  MAP_PIXELS_PER_METER,
  MAP_SIZE_PX,
  floorLabel,
  type Building,
  type Floor,
} from '@/lib/constants'
import {
  FLOOR_PLAN_SVG_ENABLED,
  LEGEND_LABELS,
  LEGEND_ORDER,
  buildingBounds,
  floorPlanMeta,
  floorPlanPngSrc,
  floorPlanSvgSrc,
  type LegendKind,
  type PlanBox,
} from '@/lib/floorPlanMeta'
import { useReducedMotion } from '@/lib/reducedMotion'
import { scopePlanMarkup, usePlanSvg } from './planSvgStore'
import {
  ZOOM_STEP,
  applyViewCommand,
  clamp,
  clampView,
  fitScale,
  fittedView,
  zoomAbout,
  type PlanView,
  type ViewCommand,
} from './planView'

export type { PlanView, ViewCommand } from './planView'

/**
 * The one floor-plan map. FloorPlanMap (guessing) and AreaMap (explore and
 * the area editor) are thin wrappers over it, so both get the same plan,
 * the same gestures and the same controls.
 *
 * ── Coordinates ─────────────────────────────────────────────────────────────
 * Everything the props take or hand back is in the 2000 x 2000 plan space of
 * the PNG sheets, which is also the SVG's viewBox: a guess or a panorama at
 * (x, y) is drawn at (x, y) whichever of the two is on screen. The view only
 * changes what is drawn, never the numbers.
 *
 * ── What is drawn ───────────────────────────────────────────────────────────
 * The vector plan (public/maps/svg) is fetched once and inlined, so its
 * classes take their colours from components/map/floorPlan.css (light, dark,
 * high contrast). With NEXT_PUBLIC_MAP_SVG=off, for a floor without a vector
 * plan, or when the SVG fails to load, the PNG sheet is drawn in the same
 * place instead. Room labels, the legend and every control are HTML on top,
 * so text stays at least 11 px at any zoom.
 *
 * ── Input ───────────────────────────────────────────────────────────────────
 * Drag pans, the wheel and two fingers zoom, a double tap zooms in. A press
 * only becomes a drag past a few pixels and only then captures the pointer,
 * so buttons drawn in the overlay are ordinary buttons. With the viewport
 * focused: arrows pan, + and - zoom, 0 fits the building, 1 to 5 pick a
 * floor and Enter taps the middle of the view (for placing a pin without a
 * pointer). Elements marked `data-ui` never start a gesture.
 *
 * ── Control from the parent, no refs ────────────────────────────────────────
 * `floor`/`onFloorChange`, `open`/`onOpenChange` and `viewCommand` are plain
 * props, so a screen can drive the map from its own hotkeys (M, Tab, 1 to 5,
 * Esc) by setting state.
 */

export interface PlanPoint {
  x: number
  y: number
}

/** What an overlay render prop gets: how to place things on the plan. */
export interface PlanApi {
  building: Building
  floor: Floor
  view: PlanView
  /** Screen pixels per plan pixel right now. */
  k: number
  size: { w: number; h: number }
  /** Plan point to viewport pixels (for `left` / `top`). */
  toScreen: (x: number, y: number) => { left: number; top: number }
  /** Viewport pixels to a plan point. */
  toPlan: (sx: number, sy: number) => PlanPoint
}

/** A press the parent claimed (see `onPressStart`). */
export interface PressHandler {
  /** Every move once the press has become a drag. `dx`/`dy` are plan px since the press. */
  move?: (p: { plan: PlanPoint; dx: number; dy: number }) => void
  /** The press ended. `moved` false means it stayed a tap. */
  end?: (p: { plan: PlanPoint; moved: boolean; cancelled: boolean; target: HTMLElement }) => void
}

export interface FloorPlanCanvasProps {
  building: Building
  floor: Floor
  /** Shows the floor buttons. Without it the floor is fixed by the parent. */
  onFloorChange?: (floor: Floor) => void
  /** Floors marked with a dot on their button (the floor your pin is on). */
  floorMarks?: readonly Floor[]
  /** Read out after a marked floor's name. Defaults to the game's ", tu jest twoja pinezka". */
  floorMarkLabel?: string
  /**
   * Only these floors get a button (and a number key). Defaults to every
   * floor of the building; an answer map passes just the floors with a pin.
   */
  floorChoices?: readonly Floor[]
  /** The part of the sheet to fit at zoom 1. Defaults to the building. */
  frame?: PlanBox
  /** Where to start. Later changes are ignored; use `viewCommand` to move. */
  initialView?: PlanView | null
  /** Every settled change of view, for a parent that remembers it. */
  onViewChange?: (view: PlanView) => void
  viewCommand?: ViewCommand | null
  /** A clean tap on the plan (not a drag, not a double tap), in plan px. */
  onTap?: (point: PlanPoint, info: { target: HTMLElement }) => void
  /**
   * Lets the parent claim a press before it becomes a pan: return a handler
   * to receive the drag (moving or resizing something, drawing a box), or
   * nothing to let the map pan.
   */
  onPressStart?: (info: { plan: PlanPoint; target: HTMLElement }) => PressHandler | null | undefined
  /** A pin drawn on the plan, its tip at this point. Only pass it for this floor. */
  pin?: PlanPoint | null
  /** The pin art, about 36 x 46, tip at the bottom centre. */
  pinContent?: ReactNode
  /** Makes the pin draggable. `end` fires once, when it is let go. */
  onPinDrag?: (point: PlanPoint, phase: 'move' | 'end') => void
  /** Anything else on the plan. Absolutely positioned children of the overlay layer. */
  overlay?: (api: PlanApi) => ReactNode
  /** Chips stacked in the bottom-left corner, above the scale bar. */
  corner?: ReactNode
  /** Under the plan: the confirm bar. Gets the safe-area padding in a sheet. */
  footer?: ReactNode
  legend?: boolean
  labels?: boolean
  zoomControls?: boolean
  scaleBar?: boolean
  /** Cursor over the plan while nothing is being dragged. */
  cursor?: string
  /** Shown when neither the SVG nor the PNG can be drawn. */
  unavailable?: ReactNode
  /** Accessible name of the plan viewport. */
  label?: string
  /** `sheet`: full height on a phone, a drawer on the right from `sm`. */
  presentation?: 'inline' | 'sheet'
  /** Sheet only. The sheet stays mounted while closed, so nothing is lost. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  sheetTitle?: string
  className?: string
  viewportClassName?: string
}

const DRAG_THRESHOLD_PX = 4
const DOUBLE_TAP_MS = 320
const DOUBLE_TAP_PX = 28
const KEY_PAN_PX = 80
const NICE_DISTS_M = [0.5, 1, 2, 5, 10, 20, 50]
/** Labels drawn on the plan. Generic kinds are left to the legend. */
const LABELLED_KINDS = new Set(['wc', 'klatka'])

type Gesture =
  | { kind: 'pan'; startX: number; startY: number; from: PlanView; moved: boolean }
  | { kind: 'pin'; startX: number; startY: number; offX: number; offY: number; moved: boolean }
  | { kind: 'claimed'; startX: number; startY: number; handler: PressHandler; moved: boolean }

function floorsOf(building: Building): Floor[] {
  return (Object.keys(FLOOR_MAP_IMAGES[building]).map(Number) as Floor[]).sort((a, b) => a - b)
}

function isControl(el: HTMLElement) {
  return Boolean(el.closest('button, a, input, select, textarea, [data-ui]'))
}

export default function FloorPlanCanvas({
  building,
  floor,
  onFloorChange,
  floorMarks = [],
  floorMarkLabel = ', tu jest twoja pinezka',
  floorChoices,
  frame: frameProp,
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
  footer,
  legend = true,
  labels = true,
  zoomControls = true,
  scaleBar = true,
  cursor,
  unavailable,
  label,
  presentation = 'inline',
  open = true,
  onOpenChange,
  sheetTitle = 'Mapa',
  className = '',
  viewportClassName = '',
}: FloorPlanCanvasProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  const scope = `fp${useId().replace(/[^a-zA-Z0-9]/g, '')}`

  const frame = useMemo<PlanBox>(() => frameProp ?? buildingBounds(building), [frameProp, building])
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [view, setView] = useState<PlanView>(() => initialView ?? fittedView(frame))
  const [glide, setGlide] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [legendOpen, setLegendOpen] = useState(false)
  const [failedPng, setFailedPng] = useState<string | null>(null)

  const measured = size.w > 0 && size.h > 0
  const fitK = fitScale(size.w, size.h, frame)
  const v = measured ? clampView(view, frame, fitK) : view
  const k = fitK * v.zoom
  const ox = size.w / 2 - v.cx * k
  const oy = size.h / 2 - v.cy * k
  const toScreen = (x: number, y: number) => ({ left: x * k + ox, top: y * k + oy })
  const toPlan = (sx: number, sy: number) => ({ x: (sx - ox) / k, y: (sy - oy) / k })

  /* A new building is a new frame: start from its fitted view. Derived state
     during render, as this repo lints setState-in-effect. */
  const [viewBuilding, setViewBuilding] = useState(building)
  if (building !== viewBuilding) {
    setViewBuilding(building)
    setView(fittedView(buildingBounds(building)))
  }

  /* Commands from the parent, applied once the viewport has a size, so a
     command that arrives before layout is honoured on the first sized render. */
  const [appliedSeq, setAppliedSeq] = useState<number | null>(null)
  if (viewCommand && viewCommand.seq !== appliedSeq && measured) {
    setAppliedSeq(viewCommand.seq)
    const next = applyViewCommand(viewCommand, v, size.w, size.h, frame, fitK)
    if (next) {
      setGlide((viewCommand.glide ?? true) && !reduced)
      setView(next)
    }
  }

  const notifyView = useEffectEvent((next: PlanView) => onViewChange?.(next))
  useEffect(() => {
    if (measured) notifyView(v)
    // Only the numbers matter; `v` is a fresh object every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measured, v.zoom, v.cx, v.cy])

  // Track the viewport so plan <-> screen stays right through resizes.
  useEffect(() => {
    const el = viewportRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([entry]) => {
      const r = entry.contentRect
      setSize((s) => (s.w === r.width && s.h === r.height ? s : { w: r.width, h: r.height }))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  /* ── What to draw ──────────────────────────────────────────────────────── */

  const floors = floorsOf(building).filter((f) => !floorChoices || floorChoices.includes(f))
  const svgSrc = FLOOR_PLAN_SVG_ENABLED ? floorPlanSvgSrc(building, floor) : null
  const prefetch = FLOOR_PLAN_SVG_ENABLED
    ? floors.map((f) => floorPlanSvgSrc(building, f)).filter((s): s is string => Boolean(s) && s !== svgSrc)
    : []
  const svg = usePlanSvg(svgSrc, prefetch)
  const pngSrc = floorPlanPngSrc(building, floor)
  const markup = svg.status === 'ready' ? svg.markup : null
  const scoped = useMemo(() => (markup ? scopePlanMarkup(markup, scope) : null), [markup, scope])
  const mode: 'svg' | 'png' | 'loading' | 'none' =
    scoped ? 'svg' : svg.status === 'loading' ? 'loading' : pngSrc && failedPng !== pngSrc ? 'png' : 'none'
  const meta = floorPlanMeta(building, floor)

  /* ── Gestures ──────────────────────────────────────────────────────────── */

  const gesture = useRef<Gesture | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  /** Measured from the START of a pinch: pointermove is not a discrete event. */
  const pinch = useRef<{ dist: number; midX: number; midY: number; from: PlanView } | null>(null)
  /* True while the player aims with a pointer (a click focuses the plan). Enter
     then belongs to the game's "zgadnij" key instead of re-placing the pin at
     the view centre; any keyboard pan or zoom hands Enter back to the plan. */
  const pointerAim = useRef(false)
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null)

  function local(e: { clientX: number; clientY: number }) {
    const rect = viewportRef.current?.getBoundingClientRect()
    return { x: e.clientX - (rect?.left ?? 0), y: e.clientY - (rect?.top ?? 0) }
  }

  function endClaimed(cancelled: boolean, e: { clientX: number; clientY: number }, target: HTMLElement) {
    const g = gesture.current
    if (g?.kind !== 'claimed') return
    const l = local(e)
    g.handler.end?.({ plan: toPlan(l.x, l.y), moved: g.moved, cancelled, target })
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement
    if (target.closest('[data-ui]') || !measured) return
    if (e.button !== 0 && e.pointerType === 'mouse') return
    pointerAim.current = true
    setGlide(false)

    if (e.isPrimary) {
      pointers.current.clear()
      pinch.current = null
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (pointers.current.size >= 2) {
      // A second finger is a pinch, never a pan and never a tap.
      endClaimed(true, e, target)
      gesture.current = null
      setDragging(false)
      const [a, b] = [...pointers.current.values()]
      pinch.current = { dist: Math.hypot(b.x - a.x, b.y - a.y), midX: (a.x + b.x) / 2, midY: (a.y + b.y) / 2, from: v }
      for (const id of pointers.current.keys()) {
        try { e.currentTarget.setPointerCapture(id) } catch { /* already lifted */ }
      }
      return
    }

    const l = local(e)
    if (onPinDrag && pin && target.closest('[data-fp-pin]')) {
      const tip = toScreen(pin.x, pin.y)
      gesture.current = { kind: 'pin', startX: e.clientX, startY: e.clientY, offX: tip.left - l.x, offY: tip.top - l.y, moved: false }
      return
    }
    const handler = onPressStart?.({ plan: toPlan(l.x, l.y), target })
    if (handler) {
      gesture.current = { kind: 'claimed', startX: e.clientX, startY: e.clientY, handler, moved: false }
      return
    }
    gesture.current = { kind: 'pan', startX: e.clientX, startY: e.clientY, from: v, moved: false }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (pointers.current.size >= 2) {
      const start = pinch.current
      if (!start || start.dist <= 0 || fitK <= 0) return
      const [a, b] = [...pointers.current.values()]
      const dist = Math.hypot(b.x - a.x, b.y - a.y)
      if (dist <= 0) return
      const m0 = local({ clientX: start.midX, clientY: start.midY })
      const m1 = local({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 })
      const k0 = fitK * start.from.zoom
      // The plan point that was under the fingers stays under them, which
      // also makes a two-finger drag a pan.
      const px = start.from.cx + (m0.x - size.w / 2) / k0
      const py = start.from.cy + (m0.y - size.h / 2) / k0
      const zoom = clampView({ ...start.from, zoom: start.from.zoom * (dist / start.dist) }, frame, fitK).zoom
      const k1 = fitK * zoom
      setView(clampView({ zoom, cx: px - (m1.x - size.w / 2) / k1, cy: py - (m1.y - size.h / 2) / k1 }, frame, fitK))
      return
    }

    const g = gesture.current
    if (!g) return
    const dx = e.clientX - g.startX
    const dy = e.clientY - g.startY
    if (!g.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
      // Now it is a drag: take the pointer so leaving the viewport does not
      // drop it, and so the click that would follow does not land on a button.
      g.moved = true
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* fine */ }
      setDragging(true)
    }
    const l = local(e)
    switch (g.kind) {
      case 'pan':
        setView(clampView({ ...g.from, cx: g.from.cx - dx / (fitK * g.from.zoom), cy: g.from.cy - dy / (fitK * g.from.zoom) }, frame, fitK))
        return
      case 'pin': {
        const p = toPlan(l.x + g.offX, l.y + g.offY)
        onPinDrag?.({ x: clamp(p.x, 0, MAP_SIZE_PX), y: clamp(p.y, 0, MAP_SIZE_PX) }, 'move')
        return
      }
      case 'claimed':
        g.handler.move?.({ plan: toPlan(l.x, l.y), dx: dx / k, dy: dy / k })
        return
    }
  }

  function finishGesture(e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.delete(e.pointerId)
    try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* never taken */ }
    const target = e.target as HTMLElement

    if (pointers.current.size > 0) {
      // The other finger of a pinch is still down. It must not turn into a
      // pan from wherever it is, so the gesture ends here with it.
      endClaimed(true, e, target)
      pinch.current = null
      gesture.current = null
      setDragging(false)
      return
    }
    pinch.current = null
    const g = gesture.current
    if (g?.kind === 'claimed') endClaimed(cancelled, e, target)
    gesture.current = null
    setDragging(false)
    if (!g || cancelled) return

    const l = local(e)
    if (g.kind === 'pin') {
      if (g.moved) {
        const p = toPlan(l.x + g.offX, l.y + g.offY)
        onPinDrag?.({ x: clamp(p.x, 0, MAP_SIZE_PX), y: clamp(p.y, 0, MAP_SIZE_PX) }, 'end')
      }
      return
    }
    if (g.kind !== 'pan' || g.moved) return

    // A clean tap. Two in quick succession on the plan zoom in instead.
    const now = Date.now()
    const prev = lastTap.current
    if (!isControl(target) && prev && now - prev.t < DOUBLE_TAP_MS && Math.hypot(l.x - prev.x, l.y - prev.y) < DOUBLE_TAP_PX) {
      lastTap.current = null
      setGlide(!reduced)
      setView(zoomAbout(v, 2, l.x, l.y, size.w, size.h, frame, fitK))
      return
    }
    lastTap.current = { t: now, x: l.x, y: l.y }
    const p = toPlan(l.x, l.y)
    if (p.x < 0 || p.y < 0 || p.x > MAP_SIZE_PX || p.y > MAP_SIZE_PX) return
    onTap?.(p, { target })
  }

  /* A wheel over the plan zooms it and must not scroll the page. React's
     onWheel is passive, hence the native listener. */
  const onWheel = useEffectEvent((e: WheelEvent) => {
    e.preventDefault()
    if (!measured) return
    setGlide(false)
    const l = local(e)
    const factor = Math.exp(clamp(-e.deltaY, -120, 120) * 0.0022)
    setView(zoomAbout(v, factor, l.x, l.y, size.w, size.h, frame, fitK))
  })
  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const listener = (e: WheelEvent) => onWheel(e)
    el.addEventListener('wheel', listener, { passive: false })
    return () => el.removeEventListener('wheel', listener)
  }, [])

  function zoomBy(factor: number) {
    setGlide(!reduced)
    setView(zoomAbout(v, factor, size.w / 2, size.h / 2, size.w, size.h, frame, fitK))
  }

  function resetView() {
    setGlide(!reduced)
    setView(fittedView(frame))
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget || e.ctrlKey || e.metaKey || e.altKey || !measured) return
    const step = (e.shiftKey ? 3 : 1) * KEY_PAN_PX / Math.max(k, 0.0001)
    const pan = (dx: number, dy: number) => {
      setGlide(!reduced)
      setView(clampView({ ...v, cx: v.cx + dx, cy: v.cy + dy }, frame, fitK))
    }
    switch (e.key) {
      case 'ArrowLeft': pan(-step, 0); break
      case 'ArrowRight': pan(step, 0); break
      case 'ArrowUp': pan(0, -step); break
      case 'ArrowDown': pan(0, step); break
      case '+':
      case '=': zoomBy(ZOOM_STEP); break
      case '-':
      case '_': zoomBy(1 / ZOOM_STEP); break
      case '0': resetView(); break
      case 'Enter':
        if (!onTap || pointerAim.current) return
        onTap({ x: v.cx, y: v.cy }, { target: e.currentTarget })
        break
      default: {
        const n = Number(e.key) as Floor
        if (!onFloorChange || !floors.includes(n)) return
        onFloorChange(n)
      }
    }
    if (e.key.startsWith('Arrow') || ['+', '=', '-', '_', '0'].includes(e.key)) pointerAim.current = false
    e.preventDefault()
  }

  /* ── Pieces ────────────────────────────────────────────────────────────── */

  const hasFloorButtons = Boolean(onFloorChange) && floors.length > 1
  const api: PlanApi = { building, floor, view: v, k, size, toScreen, toPlan }
  const pinScreen = pin ? toScreen(pin.x, pin.y) : null
  const plan = measured && (
    <svg
      aria-hidden
      className="fp-plan pointer-events-none absolute inset-0 block"
      width={size.w}
      height={size.h}
    >
      <g className="fp-plan-layer" style={{ transform: `translate(${ox}px, ${oy}px) scale(${k})` }}>
        {mode === 'svg' && scoped && <g dangerouslySetInnerHTML={{ __html: scoped }} />}
        {mode === 'png' && pngSrc && (
          <image
            key={pngSrc}
            className="fp-plan-png"
            href={pngSrc}
            width={MAP_SIZE_PX}
            height={MAP_SIZE_PX}
            preserveAspectRatio="none"
            onError={() => setFailedPng(pngSrc)}
          />
        )}
      </g>
    </svg>
  )

  const roomLabels = labels && mode !== 'none' && meta
    ? meta.rooms
        .filter((r) => r.named || LABELLED_KINDS.has(r.kind))
        .filter((r) => Math.sqrt(r.area) * k >= 44)
        .map((r) => {
          const s = toScreen(r.anchor[0], r.anchor[1])
          return (
            <span
              key={r.id}
              aria-hidden
              className="fp-label pointer-events-none absolute z-[1] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap border-2 border-[var(--gg-edge)] px-1.5 py-[1px] font-mono text-[11px] font-bold uppercase leading-[1.25] tracking-[0.5px] shadow-[2px_2px_0_var(--gg-shadow)]"
              style={{ left: s.left, top: s.top }}
            >
              {r.name}
            </span>
          )
        })
    : null

  const body = (
    <>
      <div
        ref={viewportRef}
        role="application"
        aria-roledescription="mapa"
        aria-label={label ?? `Plan: ${BUILDING_LABELS[building]}, ${floorLabel(building, floor)}. Strzałki przesuwają, plus i minus przybliżają, Enter stawia punkt na środku.`}
        tabIndex={0}
        data-dragging={dragging || undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishGesture(e, false)}
        onPointerCancel={(e) => finishGesture(e, true)}
        onKeyDown={handleKeyDown}
        className={`fp-viewport relative min-h-[200px] flex-1 select-none overflow-hidden outline-none ${viewportClassName}`}
        style={{ cursor: dragging ? 'grabbing' : cursor ?? 'grab' }}
      >
        {plan}

        {mode === 'loading' && (
          <span className="pointer-events-none absolute inset-0 grid place-items-center font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
            Ładowanie planu…
          </span>
        )}
        {mode === 'none' && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
            {unavailable ?? <p className="m-0 font-hand text-[20px] text-[var(--gg-muted)]">Mapa niedostępna</p>}
          </div>
        )}

        {/* Plan-anchored HTML: labels, the parent's markers, the pin. */}
        {measured && (
          <div className="fp-overlay absolute inset-0 z-10">
            {roomLabels}
            {overlay?.(api)}
            {pinScreen && (
              <div
                data-fp-pin
                className="absolute z-20"
                style={{
                  left: pinScreen.left,
                  top: pinScreen.top,
                  transform: 'translate(-50%, -100%)',
                  pointerEvents: onPinDrag ? 'auto' : 'none',
                  cursor: onPinDrag ? (dragging ? 'grabbing' : 'grab') : undefined,
                  touchAction: 'none',
                }}
              >
                {pinContent}
                {/* A thumb-sized grip around the art, so the pin is easy to catch. */}
                {onPinDrag && <span aria-hidden className="absolute -inset-x-2 -bottom-1 -top-1.5" />}
              </div>
            )}
          </div>
        )}

        {/* Where Enter taps, shown only while the plan has keyboard focus. */}
        {onTap && (
          <span aria-hidden className="fp-crosshair pointer-events-none absolute left-1/2 top-1/2 z-20 h-7 w-7 -translate-x-1/2 -translate-y-1/2" />
        )}

        {/* Controls. `data-ui` keeps a press on them from starting a gesture. */}
        {legend && meta && mode !== 'none' && (
          <Legend kinds={meta.kinds} open={legendOpen} onToggle={() => setLegendOpen((o) => !o)} />
        )}

        {/* Bottom right, under the thumb, unless the floor buttons have that
            corner; then top right. On a short map the floor buttons win the
            edge outright, and pinch and the wheel still zoom. */}
        {zoomControls && !(hasFloorButtons && size.h < 400) && (
          <div data-ui className={`absolute right-2 z-30 flex flex-col gap-1.5 ${hasFloorButtons ? 'top-2' : 'bottom-2'}`}>
            <ControlButton label="Przybliż" onClick={() => zoomBy(ZOOM_STEP)}><Plus className="h-5 w-5" /></ControlButton>
            <ControlButton label="Oddal" onClick={() => zoomBy(1 / ZOOM_STEP)}><Minus className="h-5 w-5" /></ControlButton>
            <ControlButton label="Pokaż cały budynek" onClick={resetView}><Maximize2 className="h-4 w-4" /></ControlButton>
          </div>
        )}

        {hasFloorButtons && onFloorChange && (
          <FloorButtons building={building} floors={floors} floor={floor} marks={floorMarks} markLabel={floorMarkLabel} onChange={onFloorChange} />
        )}

        {(corner || (scaleBar && measured && mode !== 'none')) && (
          <div className="pointer-events-none absolute bottom-2 left-2 z-30 flex max-w-[calc(100%-5rem)] flex-col items-start gap-1.5">
            {corner}
            {scaleBar && measured && mode !== 'none' && <ScaleBar k={k} />}
          </div>
        )}
      </div>
      {presentation === 'sheet' ? (
        <div className="flex-none bg-[var(--gg-card)] pb-[env(safe-area-inset-bottom)]">{footer}</div>
      ) : (
        footer
      )}
    </>
  )

  if (presentation === 'sheet') {
    return (
      <FloorPlanSheet
        open={open}
        onClose={() => onOpenChange?.(false)}
        title={sheetTitle}
        floorText={floorLabel(building, floor)}
        className={className}
        focusRef={viewportRef}
        glide={glide}
      >
        {body}
      </FloorPlanSheet>
    )
  }

  return (
    <div className={`fp-root flex min-h-0 flex-col ${className}`} data-glide={glide || undefined}>
      {body}
    </div>
  )
}

/* ── Controls ──────────────────────────────────────────────────────────── */

const CONTROL =
  'flex h-11 w-11 cursor-pointer items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--fp-control-bg)] text-[var(--fp-control-ink)] shadow-[2px_2px_0_var(--gg-shadow)] transition-colors hover:text-[var(--gg-pink)]'

function ControlButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={CONTROL}>
      {children}
    </button>
  )
}

/** One button per floor, top floor on top, low on the right edge where a thumb rests. */
function FloorButtons({
  building,
  floors,
  floor,
  marks,
  markLabel,
  onChange,
}: {
  building: Building
  floors: Floor[]
  floor: Floor
  marks: readonly Floor[]
  markLabel: string
  onChange: (floor: Floor) => void
}) {
  return (
    <div
      data-ui
      role="group"
      aria-label="Piętro"
      className="absolute bottom-2 right-2 z-30 flex flex-col-reverse gap-1.5"
    >
      {floors.map((f) => {
        const active = f === floor
        const marked = marks.includes(f)
        return (
          <button
            key={f}
            type="button"
            aria-pressed={active}
            aria-label={`Piętro ${floorLabel(building, f)}${marked ? markLabel : ''}`}
            onClick={() => onChange(f)}
            className={`relative flex h-11 w-11 cursor-pointer items-center justify-center border-2 border-[var(--gg-edge)] font-mono text-[13px] font-bold transition-colors ${
              active
                ? 'bg-[var(--gg-lime)] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_3px_0_var(--gg-shadow)]'
                : 'bg-[var(--fp-control-bg)] text-[var(--fp-control-ink)] shadow-[2px_2px_0_var(--gg-shadow)] hover:text-[var(--gg-pink)]'
            }`}
          >
            {floorLabel(building, f)}
            {marked && (
              <span
                aria-hidden
                className="absolute -right-1.5 -top-1.5 h-3.5 w-3.5 rounded-full border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)]"
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

function Legend({ kinds, open, onToggle }: { kinds: readonly LegendKind[]; open: boolean; onToggle: () => void }) {
  const shown = LEGEND_ORDER.filter((kind) => kinds.includes(kind))
  return (
    <div data-ui className="absolute left-2 top-2 z-30 flex max-w-[calc(100%-4.5rem)] flex-col items-start gap-1.5">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex min-h-11 cursor-pointer items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--fp-control-bg)] px-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--fp-control-ink)] shadow-[2px_2px_0_var(--gg-shadow)]"
      >
        <span aria-hidden className="flex">
          {shown.slice(0, 3).map((kind) => (
            <span key={kind} className={`fp-swatch fp-swatch--${kind} -mr-1`} />
          ))}
        </span>
        <span className="ml-1">{open ? 'Ukryj legendę' : 'Legenda'}</span>
      </button>
      {open && (
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          {shown.map((kind) => (
            <li
              key={kind}
              className="flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--fp-control-bg)] px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.5px] text-[var(--fp-control-ink)] shadow-[2px_2px_0_var(--gg-shadow)]"
            >
              <span aria-hidden className={`fp-swatch fp-swatch--${kind}`} />
              {LEGEND_LABELS[kind]}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ScaleBar({ k }: { k: number }) {
  const ppm = MAP_PIXELS_PER_METER * k
  let metres = NICE_DISTS_M[0]
  for (const d of NICE_DISTS_M) if (d * ppm <= 110) metres = d
  const label = metres < 1 ? `${Math.round(metres * 100)} cm` : `${metres} m`
  return (
    <div className="flex flex-col items-start gap-1" aria-hidden>
      <span className="border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.78)] px-1.5 py-[1px] font-mono text-[11px] font-bold leading-none tracking-[1px] text-white">
        {label}
      </span>
      <div style={{ width: metres * ppm, height: 4, background: '#fff', border: '1px solid #141118' }} />
    </div>
  )
}

/* ── Sheet ─────────────────────────────────────────────────────────────── */

/**
 * Full height on a phone, a drawer on the right from `sm`. Stays mounted while
 * closed (hidden), so the plan, the view and the pin survive a close. Esc
 * inside it, the close button, or a swipe on its header (down on a phone,
 * right on the drawer) asks the parent to close it. Opening focuses the plan;
 * closing hands focus back to whatever had it.
 *
 * `fixed` geometry: no ancestor of this sheet may carry a transform, filter
 * or will-change, or it would be re-anchored to that ancestor.
 */
function FloorPlanSheet({
  open,
  onClose,
  title,
  floorText,
  className,
  focusRef,
  glide,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  floorText: string
  className: string
  focusRef: React.RefObject<HTMLDivElement | null>
  glide: boolean
  children: ReactNode
}) {
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null)
  const swipe = useRef<{ id: number; x: number; y: number; t: number; side: boolean } | null>(null)

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    focusRef.current?.focus({ preventScroll: true })
    return () => {
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true })
    }
  }, [open, focusRef])

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest('button')) return
    const side = typeof window !== 'undefined' && window.matchMedia('(min-width: 640px)').matches
    swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now(), side }
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* fine */ }
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const s = swipe.current
    if (!s || s.id !== e.pointerId) return
    setDrag(s.side ? { x: Math.max(0, e.clientX - s.x), y: 0 } : { x: 0, y: Math.max(0, e.clientY - s.y) })
  }
  function onPointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    const s = swipe.current
    if (!s || s.id !== e.pointerId) return
    swipe.current = null
    const dist = s.side ? e.clientX - s.x : e.clientY - s.y
    const speed = dist / Math.max(1, Date.now() - s.t)
    setDrag(null)
    if (dist > 110 || (dist > 36 && speed > 0.6)) onClose()
  }

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label={`${title}, ${floorText}`}
      hidden={!open}
      data-glide={glide || undefined}
      data-dragging={drag ? '' : undefined}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          onClose()
        }
      }}
      className={`fp-root fp-sheet fixed inset-0 z-[120] ${open ? 'flex' : 'hidden'} flex-col overflow-hidden bg-[var(--gg-card)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] sm:left-auto sm:w-[min(640px,62vw)] sm:border-l-[3px] sm:border-[var(--gg-edge)] sm:pl-0 sm:shadow-[-8px_0_0_rgb(0_0_0_/_0.35)] ${className}`}
      style={drag ? { translate: `${drag.x}px ${drag.y}px` } : undefined}
    >
      <div
        className="flex-none cursor-grab touch-none pt-[env(safe-area-inset-top)]"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <span aria-hidden className="fp-sheet-grab" />
        <div className="gg-panel-head py-1 pl-4 pr-1">
          <h2 className="m-0 flex items-baseline gap-2 font-display text-[19px] uppercase tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-cyan)' }}>
            {title}
            <span className="font-mono text-[13px] tracking-[1px] text-[var(--gg-yellow)]" style={{ textShadow: 'none' }}>
              {floorText}
            </span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij mapę"
            className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center border-0 bg-transparent text-white transition-colors hover:text-[var(--gg-pink)]"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
      </div>
      {children}
    </div>
  )
}
