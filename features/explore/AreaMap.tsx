'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  FLOOR_MAP_IMAGES,
  MAP_SIZE_PX,
  floorLabel,
  type Building,
  type Floor,
} from '@/lib/constants'
import { ROOM_TYPE_META, type ExplorePanoramaDTO, type MapAreaDTO, type RoomType } from '@/lib/mapAreas'
import { ggArt } from '@/lib/ggAssets'
import ViewCone from '@/features/explore/ViewCone'
import type { CameraStore } from '@/features/explore/cameraStore'

/* eslint-disable @next/next/no-img-element -- the floor plan is a fixed asset
   from /public; next/image would add a request and a layout pass for nothing. */

/**
 * A pan/zoom floor plan that draws named areas and the 360s you can stand in.
 *
 * ── Why not reuse FloorPlanMap ──────────────────────────────────────────────
 * `features/game/FloorPlanMap.tsx` is 575 lines built around one job: place a
 * single guess pin and compare it to an answer. Its state (`hasGuessed`,
 * `result`, the submit button, the pin pair, the connecting line) is guess
 * semantics all the way down. Teaching it to also render N boxes, select one,
 * drag a corner and stay read-only would mean threading a second mode through
 * every one of those, in the file the whole game's scoring UI depends on.
 *
 * So this is a second map, but it shares the things that must not diverge: the
 * floor-plan images, the natural-pixel coordinate space (`MAP_SIZE_PX`), the
 * floor/building vocabulary and the pin art, all imported from `lib`.
 * Coordinates written here mean exactly what they mean in the game.
 *
 * ── The view model ──────────────────────────────────────────────────────────
 * `scale` 1 and `pan` 0,0 is "the whole plan fitted inside the container and
 * centred", whatever the container's size. Every conversion goes through
 * `toScreen` / `toNatural`, so a resize or a rotated phone keeps what was in
 * the middle in the middle instead of pinning the plan to the top-left corner
 * and cropping its bottom half, which is what the first version did on a wide
 * desktop container.
 *
 * ── Why the pointer is captured late ────────────────────────────────────────
 * The first version called `setPointerCapture` on the container at every
 * pointerdown. Capture retargets every later event for that pointer at the
 * capturing element, so the `pointerup` a room's button was listening for
 * never reached it: nothing on the plan could be clicked with a mouse, and the
 * zoom buttons, which used the same event, silently placed a new area under
 * themselves in the editor. Now a press is a plain press until it has moved
 * further than a finger wobbles; only then does it become a drag and take the
 * capture. A clean click reaches the element that was clicked, the browser
 * fires `click` on it, and the buttons here are ordinary buttons.
 */

/** What a press on empty plan does in the editor. */
export type MapTool = 'select' | 'pin' | 'rect' | 'circle'

/** The part of an area the editor can change by dragging. */
export type AreaGeometry = Pick<MapAreaDTO, 'x' | 'y' | 'width' | 'height' | 'radius'>

export interface AreaMapProps {
  building: Building
  floor: Floor
  areas: MapAreaDTO[]
  /**
   * The 360s on this plan. Drawn as small pins rather than as areas, because a
   * viewpoint and a room footprint are different things and a reader has to be
   * able to tell at a glance which one opens a sphere.
   */
  panoramas?: ExplorePanoramaDTO[]
  selectedId?: number | null
  /**
   * Highlighted and scrolled into the middle of the view without being
   * selected. The tour and the search box both use it: a room you asked for by
   * name should not be somewhere off the edge of the plan.
   */
  focusId?: number | null
  selectedPanoramaId?: number | null
  onSelect?: (area: MapAreaDTO) => void
  onSelectPanorama?: (panorama: ExplorePanoramaDTO) => void
  /** Editor only. Which of the tools a press on empty plan is. Defaults to `select`. */
  tool?: MapTool
  /**
   * Editor only: a clean tap on empty plan, in natural pixels, with the tool
   * that was active. Its presence is what switches the editor on.
   */
  onPlace?: (x: number, y: number, tool: Exclude<MapTool, 'select'>) => void
  /** Editor only: a box dragged out with the `rect` tool. Centre and size, natural pixels. */
  onDrawRect?: (x: number, y: number, width: number, height: number) => void
  /** Editor only: the selected area was dragged, or one of its handles was. */
  onChangeGeometry?: (id: number, patch: Partial<AreaGeometry>) => void
  /** A one-line hint drawn in the plan's corner. */
  hint?: string
  /**
   * The open 360's camera. With it, the selected panorama is drawn as "you are
   * here" with a view cone that turns as you look around inside the sphere.
   */
  camera?: CameraStore
  /** What to call a 360 in its tooltip: the room it stands in, when there is one. */
  panoramaLabel?: (panorama: ExplorePanoramaDTO) => string
  /**
   * Pick mode. While set, a tap anywhere on the plan, rooms and dots included,
   * is a point handed back in natural pixels instead of a selection. The admin's
   * "which way does this photo face" click uses it.
   */
  onPick?: (x: number, y: number) => void
  className?: string
}

const MIN_SCALE = 0.5
const MAX_SCALE = 6
/** Past this many screen pixels a press is a drag. Below it, a finger wobble. */
const DRAG_THRESHOLD_PX = 4
/** Bounds the API accepts, so a handle can never drag an area into a 400. */
const RECT_MIN = 20
const RECT_MAX = 1200
const RADIUS_MIN = 15
const RADIUS_MAX = 400

type RectHandle = 'nw' | 'ne' | 'sw' | 'se'
type Handle = RectHandle | 'r'

type Gesture =
  | { kind: 'pan'; startX: number; startY: number; panX: number; panY: number; moved: boolean }
  | { kind: 'move'; id: number; startX: number; startY: number; ox: number; oy: number; moved: boolean }
  | { kind: 'resize'; id: number; handle: Handle; startX: number; startY: number; from: AreaGeometry; moved: boolean }
  | { kind: 'draw'; startX: number; startY: number; nx: number; ny: number; x1: number; y1: number; moved: boolean }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

const HANDLE_CURSOR: Record<Handle, string> = {
  nw: 'nwse-resize',
  se: 'nwse-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  r: 'ew-resize',
}

export default function AreaMap({
  building,
  floor,
  areas,
  panoramas = [],
  selectedId = null,
  focusId = null,
  selectedPanoramaId = null,
  onSelect,
  onSelectPanorama,
  tool = 'select',
  onPlace,
  onDrawRect,
  onChangeGeometry,
  hint,
  camera,
  panoramaLabel,
  onPick,
  className = '',
}: AreaMapProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const [scale, setScale] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [size, setSize] = useState({ w: 0, h: 0 })
  /** The box being dragged out with the rect tool, natural pixels. */
  const [draw, setDraw] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  /**
   * Whether the next change of view slides rather than jumps. On for the moves
   * the page asks for (a 360 opened, a room found by name), off the moment a
   * finger or the wheel takes over, so a drag never lags behind the pointer.
   */
  const [glide, setGlide] = useState(false)
  const [hoverPano, setHoverPano] = useState<number | null>(null)

  const gesture = useRef<Gesture | null>(null)
  /** Every finger currently on the plan, for the pinch below. */
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  /**
   * Where the pinch began, so every frame is computed from the START of the
   * gesture rather than from the frame before it: pointermove is not a discrete
   * event, and an incremental zoom quietly loses steps under load.
   */
  const pinch = useRef<{ dist: number; midX: number; midY: number; scale: number; px: number; py: number } | null>(null)

  const editor = Boolean(onPlace)
  const src = FLOOR_MAP_IMAGES[building]?.[floor]

  // Track the container so natural↔screen conversion stays correct through
  // resizes and orientation changes.
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      const r = entry.contentRect
      setSize({ w: r.width, h: r.height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  /* ── The view ──────────────────────────────────────────────────────────── */

  /** Screen px per natural px at scale 1: the plan fitted inside the container. */
  const fit = size.w > 0 && size.h > 0 ? Math.min(size.w, size.h) / MAP_SIZE_PX : 0
  const k = fit * scale
  const originX = (size.w - MAP_SIZE_PX * k) / 2 + pan.x
  const originY = (size.h - MAP_SIZE_PX * k) / 2 + pan.y

  const toScreen = useCallback(
    (x: number, y: number) => ({ left: x * k + originX, top: y * k + originY }),
    [k, originX, originY],
  )
  const toNatural = useCallback(
    (sx: number, sy: number) => ({ x: (sx - originX) / k, y: (sy - originY) / k }),
    [k, originX, originY],
  )

  /** The pan that puts a natural point in the middle of the container, at a given scale. */
  const panCentredOn = useCallback(
    (x: number, y: number, atScale: number) => {
      const kk = fit * atScale
      return { x: kk * (MAP_SIZE_PX / 2 - x), y: kk * (MAP_SIZE_PX / 2 - y) }
    },
    [fit],
  )

  /**
   * Zoom about a point in the container, keeping what is under it under it.
   * Zooming about the plan's corner walks whatever you were looking at off the
   * screen, and you pan it back every single time.
   */
  const zoomAbout = useCallback(
    (factor: number, lx: number, ly: number) => {
      if (fit === 0) return
      const next = clamp(scale * factor, MIN_SCALE, MAX_SCALE)
      const { x, y } = toNatural(lx, ly)
      const kk = fit * next
      setScale(next)
      setPan({
        x: lx - x * kk - (size.w - MAP_SIZE_PX * kk) / 2,
        y: ly - y * kk - (size.h - MAP_SIZE_PX * kk) / 2,
      })
    },
    [fit, scale, size.w, size.h, toNatural, setScale, setPan],
  )

  /* A wheel over the plan zooms the plan, and must not also scroll the page.
     React's onWheel is passive and cannot preventDefault, hence the native
     listener. */
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      setGlide(false)
      const rect = el.getBoundingClientRect()
      zoomAbout(e.deltaY < 0 ? 1.15 : 0.87, e.clientX - rect.left, e.clientY - rect.top)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAbout])

  /**
   * The view that frames what is drawn on this floor: its rooms and its 360s,
   * with a margin. Every plan is a 2000 px square with the building somewhere
   * inside it and the legend in a corner, so "the whole image" put the part
   * anybody wants to see in the middle third of the box. An empty floor still
   * shows the whole plan.
   */
  const framed = useCallback((): { scale: number; pan: { x: number; y: number } } => {
    if (fit === 0) return { scale: 1, pan: { x: 0, y: 0 } }
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    const grow = (x: number, y: number, hw = 0, hh = 0) => {
      x0 = Math.min(x0, x - hw); y0 = Math.min(y0, y - hh)
      x1 = Math.max(x1, x + hw); y1 = Math.max(y1, y + hh)
    }
    for (const a of areas) {
      if (a.building !== building || a.floor !== floor) continue
      if (a.shape === 'rect') grow(a.x, a.y, a.width / 2, a.height / 2)
      else if (a.shape === 'circle') grow(a.x, a.y, a.radius, a.radius)
      else grow(a.x, a.y)
    }
    for (const p of panoramas) if (p.building === building && p.floor === floor) grow(p.x, p.y)
    if (!Number.isFinite(x0)) return { scale: 1, pan: { x: 0, y: 0 } }
    const MARGIN = 140
    const MIN_SPAN = 700
    const w = Math.max(x1 - x0 + MARGIN * 2, MIN_SPAN)
    const h = Math.max(y1 - y0 + MARGIN * 2, MIN_SPAN)
    const next = clamp(Math.min(size.w / (w * fit), size.h / (h * fit)), MIN_SCALE, MAX_SCALE)
    return { scale: next, pan: panCentredOn((x0 + x1) / 2, (y0 + y1) / 2, next) }
  }, [fit, areas, panoramas, building, floor, size.w, size.h, panCentredOn])

  /* Bring a focused area or a freshly opened 360 into the middle of the view,
     and frame a floor when it is switched to. Derived state adjusted during
     render rather than in an effect: this repo lints `set-state-in-effect` as an
     error, and an effect would also paint one frame with the old view. Waits for
     a measured container, so a focus that arrives before layout is honoured on
     the first sized render. Later adjustments win, so a 360 opened on another
     floor is centred rather than merely framed. */
  const floorKey = `${building}:${floor}`
  const [framedFloor, setFramedFloor] = useState<string | null>(null)
  const reframing = floorKey !== framedFloor && fit > 0
  if (reframing) {
    setFramedFloor(floorKey)
    const view = framed()
    // The first framing is the page arriving: nothing to slide from.
    setGlide(framedFloor !== null)
    setScale(view.scale)
    setPan(view.pan)
  }
  const [centredArea, setCentredArea] = useState<number | null>(null)
  if (focusId !== centredArea && fit > 0) {
    setCentredArea(focusId)
    const area = focusId !== null ? areas.find((a) => a.id === focusId) : null
    if (area) {
      const target = Math.max(scale, 1.6)
      setGlide(true)
      setScale(target)
      setPan(panCentredOn(area.x, area.y, target))
    }
  }
  const [centredPano, setCentredPano] = useState<number | null>(null)
  if (selectedPanoramaId !== centredPano && fit > 0) {
    setCentredPano(selectedPanoramaId)
    const p = selectedPanoramaId !== null ? panoramas.find((x) => x.id === selectedPanoramaId) : null
    if (p) {
      const target = Math.max(scale, 1.6)
      // A step along a corridor that stays in the middle of the view leaves the
      // plan alone: a map that lurches on every step is harder to read than one
      // whose marker walks across it.
      const kk = fit * target
      const sx = p.x * kk + (size.w - MAP_SIZE_PX * kk) / 2 + pan.x
      const sy = p.y * kk + (size.h - MAP_SIZE_PX * kk) / 2 + pan.y
      const inMiddle = !reframing && target === scale
        && sx > size.w * 0.2 && sx < size.w * 0.8 && sy > size.h * 0.2 && sy < size.h * 0.8
      if (!inMiddle) {
        setGlide(true)
        setScale(target)
        setPan(panCentredOn(p.x, p.y, target))
      }
    }
  }

  /* ── Pointer handling ──────────────────────────────────────────────────── */

  const selectedArea = selectedId !== null ? areas.find((a) => a.id === selectedId) ?? null : null

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement
    // The zoom buttons are ordinary buttons; a press on one is not a gesture.
    if (target.closest('[data-ui]')) return
    setGlide(false)

    if (e.isPrimary) {
      pointers.current.clear()
      pinch.current = null
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (pointers.current.size >= 2) {
      // A second finger is a pinch, never a pan and never a tap.
      gesture.current = null
      setDraw(null)
      const [a, b] = [...pointers.current.values()]
      pinch.current = {
        dist: Math.hypot(b.x - a.x, b.y - a.y),
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
        scale,
        px: pan.x,
        py: pan.y,
      }
      for (const id of pointers.current.keys()) {
        try { e.currentTarget.setPointerCapture(id) } catch { /* already lifted */ }
      }
      return
    }

    const rect = e.currentTarget.getBoundingClientRect()
    const local = { x: e.clientX - rect.left, y: e.clientY - rect.top }
    const natural = toNatural(local.x, local.y)

    const handle = target.closest<HTMLElement>('[data-handle]')?.dataset.handle as Handle | undefined
    if (editor && handle && selectedArea && onChangeGeometry) {
      gesture.current = {
        kind: 'resize',
        id: selectedArea.id,
        handle,
        startX: e.clientX,
        startY: e.clientY,
        from: { x: selectedArea.x, y: selectedArea.y, width: selectedArea.width, height: selectedArea.height, radius: selectedArea.radius },
        moved: false,
      }
      return
    }

    const areaEl = target.closest<HTMLElement>('[data-area-id]')
    const pressedId = areaEl ? Number(areaEl.dataset.areaId) : null
    if (editor && onChangeGeometry && selectedArea && pressedId === selectedArea.id) {
      gesture.current = {
        kind: 'move',
        id: selectedArea.id,
        startX: e.clientX,
        startY: e.clientY,
        ox: selectedArea.x,
        oy: selectedArea.y,
        moved: false,
      }
      return
    }

    const onEmptyPlan = !target.closest('button')
    if (editor && tool === 'rect' && onEmptyPlan && fit > 0) {
      gesture.current = { kind: 'draw', startX: e.clientX, startY: e.clientY, nx: natural.x, ny: natural.y, x1: natural.x, y1: natural.y, moved: false }
      return
    }

    gesture.current = { kind: 'pan', startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y, moved: false }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    /* Pinch. A phone has no wheel, and this plan is the whole point of the page,
       so two fingers had to mean something. Zooming about the midpoint and then
       adding the midpoint's own movement gives a two-finger pan for free. */
    if (pointers.current.size >= 2) {
      const start = pinch.current
      const rect = wrapRef.current?.getBoundingClientRect()
      if (!start || !rect || start.dist <= 0 || fit === 0) return
      const [a, b] = [...pointers.current.values()]
      const dist = Math.hypot(b.x - a.x, b.y - a.y)
      if (dist <= 0) return
      const midX = (a.x + b.x) / 2
      const midY = (a.y + b.y) / 2

      const next = clamp(start.scale * (dist / start.dist), MIN_SCALE, MAX_SCALE)
      const k0 = fit * start.scale
      const k1 = fit * next
      // The natural point under where the fingers started, from the START view.
      const lx = start.midX - rect.left
      const ly = start.midY - rect.top
      const nx = (lx - ((size.w - MAP_SIZE_PX * k0) / 2 + start.px)) / k0
      const ny = (ly - ((size.h - MAP_SIZE_PX * k0) / 2 + start.py)) / k0
      setScale(next)
      setPan({
        x: lx - nx * k1 - (size.w - MAP_SIZE_PX * k1) / 2 + (midX - start.midX),
        y: ly - ny * k1 - (size.h - MAP_SIZE_PX * k1) / 2 + (midY - start.midY),
      })
      return
    }

    const g = gesture.current
    if (!g) return
    const dx = e.clientX - g.startX
    const dy = e.clientY - g.startY
    if (!g.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
      // Now it is a drag: take the pointer so leaving the container mid-drag
      // does not drop it, and so the click that would follow lands here and
      // not on whichever room the pointer happens to be over.
      g.moved = true
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* fine */ }
      setDragging(true)
    }

    switch (g.kind) {
      case 'pan':
        setPan({ x: g.panX + dx, y: g.panY + dy })
        return
      case 'move':
        if (k > 0) {
          onChangeGeometry?.(g.id, {
            x: Math.round(clamp(g.ox + dx / k, 0, MAP_SIZE_PX)),
            y: Math.round(clamp(g.oy + dy / k, 0, MAP_SIZE_PX)),
          })
        }
        return
      case 'resize':
        if (k > 0) onChangeGeometry?.(g.id, resizeFrom(g.from, g.handle, dx / k, dy / k))
        return
      case 'draw': {
        const rect = e.currentTarget.getBoundingClientRect()
        const n = toNatural(e.clientX - rect.left, e.clientY - rect.top)
        // Kept on the gesture as well as in state: the pointerup that ends the
        // drag can arrive before the last move has rendered.
        g.x1 = clamp(n.x, 0, MAP_SIZE_PX)
        g.y1 = clamp(n.y, 0, MAP_SIZE_PX)
        setDraw({ x0: g.nx, y0: g.ny, x1: g.x1, y1: g.y1 })
        return
      }
    }
  }

  function finishGesture(e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) {
    pointers.current.delete(e.pointerId)
    try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* never taken */ }

    if (pointers.current.size > 0) {
      // The other finger of a pinch is still down. It must not turn into a
      // pan from wherever it is, so the gesture ends here with it.
      pinch.current = null
      gesture.current = null
      setDraw(null)
      setDragging(false)
      return
    }
    pinch.current = null
    const g = gesture.current
    gesture.current = null
    setDragging(false)
    if (!g || cancelled) { setDraw(null); return }

    if (g.kind === 'draw') {
      setDraw(null)
      if (g.moved) {
        const width = Math.abs(g.x1 - g.nx)
        const height = Math.abs(g.y1 - g.ny)
        if (width >= RECT_MIN && height >= RECT_MIN && onDrawRect) {
          onDrawRect(
            Math.round((g.nx + g.x1) / 2),
            Math.round((g.ny + g.y1) / 2),
            Math.round(Math.min(RECT_MAX, width)),
            Math.round(Math.min(RECT_MAX, height)),
          )
          return
        }
      }
      if (!g.moved) onPlace?.(Math.round(g.nx), Math.round(g.ny), 'rect')
      return
    }

    if (g.kind !== 'pan' || g.moved) return
    // Pick mode: any clean tap is a point. Rooms and dots ignore the pointer
    // while it is on (see below), so the tap lands here even over one of them.
    if (onPick) {
      const rect = e.currentTarget.getBoundingClientRect()
      const { x, y } = toNatural(e.clientX - rect.left, e.clientY - rect.top)
      if (x >= 0 && y >= 0 && x <= MAP_SIZE_PX && y <= MAP_SIZE_PX) onPick(Math.round(x), Math.round(y))
      return
    }
    // A clean tap on empty plan. Not on a room or a pin: without capture the
    // target is the real element, and a button's tap is that button's click.
    if (!editor || tool === 'select' || tool === 'rect') return
    if ((e.target as HTMLElement).closest('button')) return
    const rect = e.currentTarget.getBoundingClientRect()
    const { x, y } = toNatural(e.clientX - rect.left, e.clientY - rect.top)
    if (x < 0 || y < 0 || x > MAP_SIZE_PX || y > MAP_SIZE_PX) return
    onPlace?.(Math.round(x), Math.round(y), tool)
  }

  /* ── What is on this floor ─────────────────────────────────────────────── */

  const visible = areas.filter((a) => a.building === building && a.floor === floor)
  const visiblePanoramas = panoramas.filter((p) => p.building === building && p.floor === floor)
  // Footprints under pins, so a pin standing inside a room is still clickable.
  const footprints = visible.filter((a) => a.shape !== 'pin')
  const pins = visible.filter((a) => a.shape === 'pin')

  const cursor = dragging
    ? 'grabbing'
    : onPick || (editor && tool !== 'select')
      ? 'crosshair'
      : 'grab'

  const sel = editor && selectedArea && selectedArea.building === building && selectedArea.floor === floor
    ? selectedArea
    : null

  /** Rooms and dots step aside in pick mode, so a tap on them is a tap on the plan. */
  const markerPointer = onPick ? 'none' : undefined

  return (
    <div
      ref={wrapRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishGesture(e, false)}
      onPointerCancel={(e) => finishGesture(e, true)}
      className={`relative touch-none overflow-hidden border-[3px] border-[var(--gg-edge)] bg-white ${glide ? 'gg-map-glide' : ''} ${className}`}
      style={{ cursor }}
    >
      {src ? (
        <img
          src={src}
          alt={`Plan: ${floorLabel(building, floor)}`}
          draggable={false}
          className="pointer-events-none absolute origin-top-left select-none"
          style={{
            width: MAP_SIZE_PX * k,
            height: MAP_SIZE_PX * k,
            left: originX,
            top: originY,
            maxWidth: 'none',
            imageRendering: 'auto',
          }}
        />
      ) : (
        <div className="flex h-full items-center justify-center">
          <span className="gg-meta text-[#5c5448]">Brak planu tego piętra</span>
        </div>
      )}

      {footprints.map((area) => {
        const { left, top } = toScreen(area.x, area.y)
        const meta = ROOM_TYPE_META[area.roomType as RoomType] ?? ROOM_TYPE_META.other
        const isSelected = area.id === selectedId
        const isFocus = area.id === focusId
        const isRect = area.shape === 'rect'

        // 22px is the floor for both shapes: zoomed out, a real room can shrink
        // below the size of a fingertip, and an area nobody can tap is an area
        // nobody can read.
        const width = Math.max(22, (isRect ? area.width : area.radius * 2) * k)
        const height = Math.max(22, (isRect ? area.height : area.radius * 2) * k)

        return (
          <button
            key={area.id}
            type="button"
            data-area-id={area.id}
            title={area.name}
            aria-label={area.name}
            onClick={() => onSelect?.(area)}
            className={`absolute -translate-x-1/2 -translate-y-1/2 overflow-hidden p-0 ${
              isRect ? 'rounded-[3px]' : 'rounded-full'
            }`}
            style={{
              left,
              top,
              width,
              height,
              zIndex: isSelected ? 2 : 1,
              cursor: editor && isSelected ? 'move' : 'pointer',
              pointerEvents: markerPointer,
              background: 'transparent',
              borderWidth: isSelected || isFocus ? 3 : 2,
              borderStyle: editor && !area.isPublished ? 'dashed' : 'solid',
              borderColor: isSelected || isFocus ? 'var(--gg-pink)' : meta.colour,
              boxShadow: isSelected || isFocus
                ? '0 0 0 3px rgb(255 61 154 / 0.35), 0 0 0 1px var(--gg-edge)'
                : '0 0 0 1px var(--gg-edge)',
            }}
          >
            {/* The fill is its own layer so the outline stays solid while the
                inside is see-through enough to read the plan underneath. */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{ background: meta.colour, opacity: isSelected || isFocus ? 0.42 : 0.2 }}
            />
          </button>
        )
      })}

      {/* Room names, in full. They used to live inside the room's box and be
          cut to fit, so the plan read "SALA RELIGIJNO…", "ŁAZ…" and "KA…". A
          name now wraps to two lines and may be wider than a narrow room, and
          only a room too small to tap at this zoom hides its name, until it is
          zoomed in on or picked. Never a target: a tap goes to the room below. */}
      {footprints.map((area) => {
        const isSelected = area.id === selectedId
        const isFocus = area.id === focusId
        const width = (area.shape === 'rect' ? area.width : area.radius * 2) * k
        if (width < 34 && !isSelected && !isFocus) return null
        const { left, top } = toScreen(area.x, area.y)
        const meta = ROOM_TYPE_META[area.roomType as RoomType] ?? ROOM_TYPE_META.other
        return (
          <span
            key={`label-${area.id}`}
            aria-hidden
            className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 justify-center"
            style={{ left, top, width: Math.max(width - 8, 92), zIndex: isSelected || isFocus ? 5 : 2 }}
          >
            <span
              className="line-clamp-2 border-2 px-1.5 py-[1px] text-center font-mono text-[9px] font-bold uppercase leading-[1.2] tracking-[0.5px] shadow-[2px_2px_0_var(--gg-shadow)] [text-wrap:balance]"
              style={{
                background: meta.colour,
                color: meta.ink,
                borderColor: isSelected || isFocus ? 'var(--gg-pink)' : 'var(--gg-edge)',
              }}
            >
              {area.name}
            </span>
          </span>
        )
      })}

      {/* The 360s, as small dots the way a map app marks where you can stand.
          The pins they replace were 30 px discs that sat on top of the room
          names and on top of each other. The hit area stays 28 px for a thumb. */}
      {visiblePanoramas.map((p) => {
        const isSelected = p.id === selectedPanoramaId
        if (isSelected && camera) return null
        const { left, top } = toScreen(p.x, p.y)
        const label = panoramaLabel?.(p) ?? p.name
        return (
          <button
            key={`pano-${p.id}`}
            type="button"
            aria-label={`Stań tutaj: ${label}`}
            onClick={() => { setHoverPano(null); onSelectPanorama?.(p) }}
            onPointerEnter={() => setHoverPano(p.id)}
            onPointerLeave={() => setHoverPano((h) => (h === p.id ? null : h))}
            className="group absolute grid -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0"
            style={{ left, top, width: 28, height: 28, zIndex: isSelected ? 4 : 3, pointerEvents: markerPointer }}
          >
            <span
              aria-hidden
              className={`block rounded-full border-2 border-white transition-transform duration-150 group-hover:scale-125 group-focus-visible:scale-125 ${
                isSelected ? 'h-4 w-4 bg-[var(--gg-pink)]' : 'h-[13px] w-[13px] bg-[#1FA9E0]'
              }`}
              style={{ boxShadow: '0 0 0 1.5px #141118, 0 2px 3px rgb(0 0 0 / 0.35)' }}
            />
          </button>
        )
      })}

      {/* "You are here", with the cone of what the open 360 is looking at. */}
      {camera && selectedPanoramaId !== null && (() => {
        const p = visiblePanoramas.find((x) => x.id === selectedPanoramaId)
        if (!p) return null
        const { left, top } = toScreen(p.x, p.y)
        return (
          <ViewCone
            store={camera}
            panoramaId={p.id}
            northYaw={p.northYaw}
            left={left}
            top={top}
            reach={Math.max(46, Math.min(96, 160 * k))}
            className="z-[4]"
          />
        )
      })()}

      {/* The name of the dot under the pointer. Not for the one you stand on:
          it turns into the cone when clicked, so it never gets its pointerleave. */}
      {hoverPano !== null && hoverPano !== selectedPanoramaId && !onPick && (() => {
        const p = visiblePanoramas.find((x) => x.id === hoverPano)
        if (!p) return null
        const { left, top } = toScreen(p.x, p.y)
        return (
          <span
            aria-hidden
            className="pointer-events-none absolute z-[9] -translate-x-1/2 whitespace-nowrap border-2 border-[var(--gg-edge)] bg-[var(--gg-deep)] px-2 py-[2px] font-mono text-[9px] font-bold uppercase tracking-[1px] text-white shadow-[2px_2px_0_var(--gg-shadow)]"
            style={{ left, top: top - 34 }}
          >
            360 · {panoramaLabel?.(p) ?? p.name}
          </span>
        )
      })()}

      {/* Point markers: the answer pin from the puzzle reveal, with the name
          hanging under it the way "Cel" does there. The wrapper's bottom edge
          is the coordinate, so the tip marks the exact spot. */}
      {pins.map((area) => {
        const { left, top } = toScreen(area.x, area.y)
        const meta = ROOM_TYPE_META[area.roomType as RoomType] ?? ROOM_TYPE_META.other
        const isSelected = area.id === selectedId
        const isFocus = area.id === focusId
        return (
          <button
            key={area.id}
            type="button"
            data-area-id={area.id}
            title={area.name}
            aria-label={area.name}
            onClick={() => onSelect?.(area)}
            className="absolute -translate-x-1/2 -translate-y-full border-0 bg-transparent p-0"
            style={{
              left,
              top,
              width: 34,
              height: 42,
              zIndex: isSelected || isFocus ? 6 : 5,
              cursor: editor && isSelected ? 'move' : 'pointer',
              opacity: editor && !area.isPublished ? 0.6 : 1,
              pointerEvents: markerPointer,
            }}
          >
            <img
              src={ggArt('pinTarget')}
              alt=""
              aria-hidden
              draggable={false}
              width={34}
              height={42}
              className="pointer-events-none block w-[34px] max-w-none select-none object-contain"
              style={{
                filter: isSelected || isFocus
                  ? 'drop-shadow(0 0 0 var(--gg-pink)) drop-shadow(2px 3px 0 rgb(0 0 0 / 0.45))'
                  : 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.45))',
                transform: isSelected || isFocus ? 'scale(1.15)' : undefined,
                transformOrigin: 'bottom center',
              }}
            />
            <span
              className="pointer-events-none absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap border-2 px-[7px] py-[2px] font-mono text-[9px] font-bold tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)]"
              style={{
                background: meta.colour,
                color: meta.ink,
                borderColor: isSelected || isFocus ? 'var(--gg-pink)' : 'var(--gg-edge)',
              }}
            >
              {area.name}
            </span>
          </button>
        )
      })}

      {/* Resize handles on the selected area, editor only. */}
      {sel && onChangeGeometry && sel.shape !== 'pin' && (() => {
        const c = toScreen(sel.x, sel.y)
        const hw = (sel.shape === 'rect' ? sel.width : sel.radius * 2) * k / 2
        const hh = (sel.shape === 'rect' ? sel.height : sel.radius * 2) * k / 2
        const handles: { id: Handle; x: number; y: number }[] = sel.shape === 'rect'
          ? [
              { id: 'nw', x: c.left - hw, y: c.top - hh },
              { id: 'ne', x: c.left + hw, y: c.top - hh },
              { id: 'sw', x: c.left - hw, y: c.top + hh },
              { id: 'se', x: c.left + hw, y: c.top + hh },
            ]
          : [{ id: 'r', x: c.left + hw, y: c.top }]
        return handles.map((h) => (
          <span
            key={h.id}
            data-handle={h.id}
            role="presentation"
            className="absolute z-[7] block h-4 w-4 -translate-x-1/2 -translate-y-1/2 border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] shadow-[1px_1px_0_var(--gg-shadow)]"
            style={{ left: h.x, top: h.y, cursor: HANDLE_CURSOR[h.id], touchAction: 'none' }}
          />
        ))
      })()}

      {/* The box being drawn. */}
      {draw && (() => {
        const a = toScreen(Math.min(draw.x0, draw.x1), Math.min(draw.y0, draw.y1))
        const b = toScreen(Math.max(draw.x0, draw.x1), Math.max(draw.y0, draw.y1))
        return (
          <span
            aria-hidden
            className="pointer-events-none absolute z-[8] block border-[3px] border-dashed border-[var(--gg-pink)] bg-[rgb(255_61_154_/_0.18)]"
            style={{ left: a.left, top: a.top, width: b.left - a.left, height: b.top - a.top }}
          />
        )
      })()}

      {onPick && (
        <span className="pointer-events-none absolute inset-x-2 top-2 z-10 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-1.5 text-center font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[3px_3px_0_var(--gg-shadow)]">
          Kliknij miejsce, na które patrzysz w 360
        </span>
      )}

      {hint && (
        <span className="pointer-events-none absolute bottom-2 left-2 z-10 max-w-[70%] border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.78)] px-2 py-[3px] font-mono text-[9px] font-bold tracking-[1px] text-white">
          {hint}
        </span>
      )}

      {/* Zoom controls. Two fingers and the wheel work too, but a one-handed
          phone user only has the one, and 40px is the smallest square a thumb
          hits. `data-ui` keeps a press here from starting a pan. */}
      <div data-ui className="absolute bottom-2 right-2 z-10 flex flex-col gap-1.5">
        {([['+', 1.3], ['−', 0.77]] as const).map(([label, factor]) => (
          <button
            key={label}
            type="button"
            aria-label={label === '+' ? 'Przybliż' : 'Oddal'}
            onClick={() => { setGlide(true); zoomAbout(factor, size.w / 2, size.h / 2) }}
            className="h-10 w-10 cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] font-num text-[17px] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)] sm:h-8 sm:w-8 sm:text-[15px]"
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          aria-label="Pokaż całe piętro"
          title="Pokaż całe piętro"
          onClick={() => {
            const view = framed()
            setGlide(true)
            setScale(view.scale)
            setPan(view.pan)
          }}
          className="grid h-10 w-10 cursor-pointer place-items-center border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] font-mono text-[15px] font-bold leading-none text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)] sm:h-8 sm:w-8"
        >
          ⤢
        </button>
      </div>
    </div>
  )
}

/**
 * A corner (or the circle's edge) dragged by a natural-pixel delta.
 *
 * The opposite corner stays put, the way every drawing program does it. Sizes
 * are clamped to what the API accepts, so no drag can produce a box the save
 * would then reject.
 */
function resizeFrom(from: AreaGeometry, handle: Handle, dx: number, dy: number): Partial<AreaGeometry> {
  if (handle === 'r') {
    return { radius: Math.round(clamp(from.radius + dx, RADIUS_MIN, RADIUS_MAX)) }
  }
  let left = from.x - from.width / 2
  let right = from.x + from.width / 2
  let top = from.y - from.height / 2
  let bottom = from.y + from.height / 2
  if (handle === 'nw' || handle === 'sw') left = Math.min(left + dx, right - RECT_MIN)
  else right = Math.max(right + dx, left + RECT_MIN)
  if (handle === 'nw' || handle === 'ne') top = Math.min(top + dy, bottom - RECT_MIN)
  else bottom = Math.max(bottom + dy, top + RECT_MIN)
  const width = clamp(right - left, RECT_MIN, RECT_MAX)
  const height = clamp(bottom - top, RECT_MIN, RECT_MAX)
  // Re-anchor on the fixed corner after clamping, so a box that hits its
  // maximum grows no further rather than sliding.
  const cx = handle === 'nw' || handle === 'sw' ? right - width / 2 : left + width / 2
  const cy = handle === 'nw' || handle === 'ne' ? bottom - height / 2 : top + height / 2
  return {
    x: Math.round(clamp(cx, 0, MAP_SIZE_PX)),
    y: Math.round(clamp(cy, 0, MAP_SIZE_PX)),
    width: Math.round(width),
    height: Math.round(height),
  }
}
