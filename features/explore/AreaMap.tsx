'use client'

import { useState } from 'react'
import { MAP_SIZE_PX, type Building, type Floor } from '@/lib/constants'
import { routeRuns } from '@/features/explore/routeRuns'
import { ROOM_TYPE_META, type ExplorePanoramaDTO, type MapAreaDTO, type RoomType } from '@/lib/mapAreas'
import type { PlanBox } from '@/lib/floorPlanMeta'
import { ggArt } from '@/lib/ggAssets'
import ViewCone from '@/features/explore/ViewCone'
import type { CameraStore } from '@/features/explore/cameraStore'
import FloorPlanCanvas, { type PressHandler, type ViewCommand } from '@/components/map/FloorPlanCanvas'
import './explore.css'

/* eslint-disable @next/next/no-img-element -- pin art is a fixed asset from
   /public; next/image would add a request and a layout pass for nothing. */

/**
 * A pan/zoom floor plan that draws named areas and the 360s you can stand in.
 *
 * A thin wrapper over components/map/FloorPlanCanvas, which draws the plan
 * and owns the view and the gestures; this file draws the areas, the 360 dots
 * and the editor's handles on top, in the same natural-pixel coordinate space
 * (`MAP_SIZE_PX`) the game scores in. Coordinates written here mean exactly
 * what they mean in the game.
 *
 * ── The view ────────────────────────────────────────────────────────────────
 * The canvas keeps the view in plan terms, so a resize or a rotated phone
 * keeps what was in the middle in the middle. This file only asks for moves:
 * frame what is on a floor when it is switched to, and bring a focused area or
 * a freshly opened 360 into the middle (see `ViewCommand`).
 *
 * ── Why the pointer is captured late ────────────────────────────────────────
 * Capturing at every pointerdown retargets the `pointerup` a room's button is
 * listening for, so nothing on the plan could be clicked with a mouse. The
 * canvas makes a press a plain press until it has moved further than a finger
 * wobbles; only then does it become a drag and take the capture. A clean click
 * reaches the element that was clicked, and the buttons here are ordinary
 * buttons. Editor drags (move, resize, draw) are claimed through
 * `onPressStart`, so they never turn into a pan.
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
  /** The walk: 360s already stood in, drawn paler with a tick. */
  visitedIds?: ReadonlySet<number>
  /** The walk: 360s one arrow away from where you stand, ringed, as a tap there is a step. */
  adjacentIds?: ReadonlySet<number>
  /** The walk: a route being followed, drawn as a line through its 360s. */
  route?: PlanRoute | null
  /** Floor buttons on the plan (FloorPlanCanvas). Without it the parent fixes the floor. */
  onFloorChange?: (floor: Floor) => void
  floorChoices?: readonly Floor[]
  floorMarks?: readonly Floor[]
  floorMarkLabel?: string
  className?: string
}

/** A route on the plan: the 360s it goes through, and where it ends. */
export interface PlanRoute {
  path: readonly number[]
  /** Index in `path` of the 360 you stand in: the line behind it is walked. */
  stepIndex: number
  goal: { building: string; floor: number; x: number; y: number } | null
}

/** Bounds the API accepts, so a handle can never drag an area into a 400. */
const RECT_MIN = 20
const RECT_MAX = 1200
const RADIUS_MIN = 15
const RADIUS_MAX = 400

type RectHandle = 'nw' | 'ne' | 'sw' | 'se'
type Handle = RectHandle | 'r'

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
  visitedIds,
  adjacentIds,
  route = null,
  onFloorChange,
  floorChoices,
  floorMarks,
  floorMarkLabel,
  className = '',
}: AreaMapProps) {
  /** The box being dragged out with the rect tool, natural pixels. */
  const [draw, setDraw] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
  const [hoverPano, setHoverPano] = useState<number | null>(null)

  const editor = Boolean(onPlace)

  /**
   * The box that frames what is drawn on this floor: its rooms and its 360s,
   * with a margin. An empty floor frames the whole building.
   */
  function framedBox(): PlanBox | null {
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
    if (!Number.isFinite(x0)) return null
    const MARGIN = 140
    return [x0 - MARGIN, y0 - MARGIN, x1 + MARGIN, y1 + MARGIN]
  }

  /* Frame a floor when it is switched to, and bring a focused area or a
     freshly opened 360 into the middle of the view. Derived state adjusted
     during render rather than in an effect: this repo lints
     `set-state-in-effect` as an error. Later adjustments win, so a 360 opened
     on another floor is centred rather than merely framed. The canvas applies
     a command once its viewport has a size, so a focus that arrives before
     layout is honoured on the first sized render. */
  const [command, setCommand] = useState<ViewCommand | null>(null)
  const nextSeq = (command?.seq ?? 0) + 1
  let pending: ViewCommand | null = null

  const floorKey = `${building}:${floor}`
  const [framedFloor, setFramedFloor] = useState<string | null>(null)
  const reframing = floorKey !== framedFloor
  if (reframing) {
    setFramedFloor(floorKey)
    const box = framedBox()
    // The first framing is the page arriving: nothing to slide from.
    const glide = framedFloor !== null
    pending = box
      ? { type: 'frame', box, minSpan: 700, glide, seq: nextSeq }
      : { type: 'reset', glide, seq: nextSeq }
  }
  const [centredArea, setCentredArea] = useState<number | null>(null)
  if (focusId !== centredArea) {
    setCentredArea(focusId)
    const area = focusId !== null ? areas.find((a) => a.id === focusId) : null
    if (area) pending = { type: 'centre', x: area.x, y: area.y, minZoom: 1.6, seq: nextSeq }
  }
  const [centredPano, setCentredPano] = useState<number | null>(null)
  if (selectedPanoramaId !== centredPano) {
    setCentredPano(selectedPanoramaId)
    const p = selectedPanoramaId !== null ? panoramas.find((x) => x.id === selectedPanoramaId) : null
    // A step along a corridor that stays in the middle of the view leaves the
    // plan alone: a map that lurches on every step is harder to read than one
    // whose marker walks across it.
    if (p) pending = { type: 'centre', x: p.x, y: p.y, minZoom: 1.6, onlyIfOutside: reframing ? undefined : 0.2, seq: nextSeq }
  }
  if (pending) setCommand(pending)

  /* ── Pointer handling ──────────────────────────────────────────────────── */

  const selectedArea = selectedId !== null ? areas.find((a) => a.id === selectedId) ?? null : null

  /** Editor drags: a handle resizes, the selected area moves, the rect tool draws. */
  function claimPress({ plan, target }: { plan: { x: number; y: number }; target: HTMLElement }): PressHandler | null {
    if (!editor) return null
    const handle = target.closest<HTMLElement>('[data-handle]')?.dataset.handle as Handle | undefined
    if (handle && selectedArea && onChangeGeometry) {
      const id = selectedArea.id
      const from: AreaGeometry = { x: selectedArea.x, y: selectedArea.y, width: selectedArea.width, height: selectedArea.height, radius: selectedArea.radius }
      return { move: ({ dx, dy }) => onChangeGeometry(id, resizeFrom(from, handle, dx, dy)) }
    }

    const areaEl = target.closest<HTMLElement>('[data-area-id]')
    const pressedId = areaEl ? Number(areaEl.dataset.areaId) : null
    if (onChangeGeometry && selectedArea && pressedId === selectedArea.id) {
      const { id, x: ox, y: oy } = selectedArea
      return {
        move: ({ dx, dy }) => onChangeGeometry(id, {
          x: Math.round(clamp(ox + dx, 0, MAP_SIZE_PX)),
          y: Math.round(clamp(oy + dy, 0, MAP_SIZE_PX)),
        }),
      }
    }

    const onEmptyPlan = !target.closest('button')
    if (tool === 'rect' && onEmptyPlan) {
      const nx = plan.x
      const ny = plan.y
      return {
        move: ({ plan: p }) => setDraw({ x0: nx, y0: ny, x1: clamp(p.x, 0, MAP_SIZE_PX), y1: clamp(p.y, 0, MAP_SIZE_PX) }),
        end: ({ plan: p, moved, cancelled }) => {
          setDraw(null)
          if (cancelled) return
          if (!moved) {
            onPlace?.(Math.round(nx), Math.round(ny), 'rect')
            return
          }
          const x1 = clamp(p.x, 0, MAP_SIZE_PX)
          const y1 = clamp(p.y, 0, MAP_SIZE_PX)
          const width = Math.abs(x1 - nx)
          const height = Math.abs(y1 - ny)
          if (width >= RECT_MIN && height >= RECT_MIN && onDrawRect) {
            onDrawRect(
              Math.round((nx + x1) / 2),
              Math.round((ny + y1) / 2),
              Math.round(Math.min(RECT_MAX, width)),
              Math.round(Math.min(RECT_MAX, height)),
            )
          }
        },
      }
    }
    return null
  }

  function handleTap(p: { x: number; y: number }, { target }: { target: HTMLElement }) {
    // Pick mode: any clean tap is a point. Rooms and dots ignore the pointer
    // while it is on (see below), so the tap lands here even over one of them.
    if (onPick) {
      onPick(Math.round(p.x), Math.round(p.y))
      return
    }
    // A clean tap on empty plan. Not on a room or a pin: a button's tap is
    // that button's click.
    if (!editor || tool === 'select' || tool === 'rect') return
    if (target.closest('button')) return
    onPlace?.(Math.round(p.x), Math.round(p.y), tool)
  }

  /* ── What is on this floor ─────────────────────────────────────────────── */

  const visible = areas.filter((a) => a.building === building && a.floor === floor)
  const visiblePanoramas = panoramas.filter((p) => p.building === building && p.floor === floor)
  // Footprints under pins, so a pin standing inside a room is still clickable.
  const footprints = visible.filter((a) => a.shape !== 'pin')
  const pins = visible.filter((a) => a.shape === 'pin')

  const cursor = onPick || (editor && tool !== 'select') ? 'crosshair' : 'grab'

  const sel = editor && selectedArea && selectedArea.building === building && selectedArea.floor === floor
    ? selectedArea
    : null

  /** Rooms and dots step aside in pick mode, so a tap on them is a tap on the plan. */
  const markerPointer = onPick ? 'none' : undefined

  return (
    <FloorPlanCanvas
      building={building}
      floor={floor}
      onFloorChange={onFloorChange}
      floorChoices={floorChoices}
      floorMarks={floorMarks}
      floorMarkLabel={floorMarkLabel}
      viewCommand={command}
      onTap={handleTap}
      onPressStart={claimPress}
      cursor={cursor}
      legend={!onPick}
      className={`relative overflow-hidden border-[3px] border-[var(--gg-edge)] ${className}`}
      unavailable={<span className="gg-meta">Brak planu tego piętra</span>}
      corner={hint ? (
        <span className="max-w-full border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.78)] px-2 py-[3px] font-mono text-[11px] font-bold tracking-[1px] text-white">
          {hint}
        </span>
      ) : undefined}
      overlay={({ toScreen, k, size }) => (
        <>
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
              const boxW = Math.max(width - 8, 92)
              // A room's own 360 often stands in its middle, right where the
              // name is, and the dot (drawn above, so it stays tappable) cut
              // the name in two: "SEKR●RIAT". Such a name sits just above the
              // dot instead. 9 px mono caps run about 6.5 px a letter.
              const textHalf = Math.min(boxW, area.name.length * 6.5 + 14) / 2
              const under = visiblePanoramas
                .map((p) => toScreen(p.x, p.y))
                .find((d) => Math.abs(d.left - left) < textHalf + 6 && Math.abs(d.top - top) < 14)
              return (
                <span
                  key={`label-${area.id}`}
                  aria-hidden
                  className={`pointer-events-none absolute flex -translate-x-1/2 justify-center ${under ? '-translate-y-full' : '-translate-y-1/2'}`}
                  style={{ left, top: under ? under.top - 11 : top, width: boxW, zIndex: isSelected || isFocus ? 5 : 2 }}
                >
                  <span
                    className="line-clamp-2 border-2 px-1.5 py-[1px] text-center font-mono text-[11px] font-bold uppercase leading-[1.2] tracking-[0.5px] shadow-[2px_2px_0_var(--gg-shadow)] [text-wrap:balance]"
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

            {/* The route being followed, under the dots it joins. */}
            {route && (
              <RouteLine route={route} panoramas={panoramas} building={building} floor={floor} toScreen={toScreen} size={size} />
            )}

            {/* The 360s, as small dots the way a map app marks where you can stand.
                The pins they replace were 30 px discs that sat on top of the room
                names and on top of each other. The hit area is 28 px for a mouse
                and 44 px for a thumb (explore.css). */}
            {visiblePanoramas.map((p) => {
              const isSelected = p.id === selectedPanoramaId
              if (isSelected && camera) return null
              const { left, top } = toScreen(p.x, p.y)
              const label = panoramaLabel?.(p) ?? p.name
              const visited = visitedIds?.has(p.id) ?? false
              const adjacent = adjacentIds?.has(p.id) ?? false
              const onRoute = route ? route.path.indexOf(p.id) > route.stepIndex : false
              return (
                <button
                  key={`pano-${p.id}`}
                  type="button"
                  aria-label={`Stań tutaj: ${label}${adjacent ? ', jeden krok stąd' : ''}${visited ? ', odwiedzone' : ''}`}
                  onClick={() => { setHoverPano(null); onSelectPanorama?.(p) }}
                  onPointerEnter={() => setHoverPano(p.id)}
                  onPointerLeave={() => setHoverPano((h) => (h === p.id ? null : h))}
                  data-visited={visited || undefined}
                  data-adjacent={adjacent || undefined}
                  data-route={onRoute || undefined}
                  className="gg-checkpoint absolute grid -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0"
                  style={{ left, top, zIndex: isSelected ? 4 : 3, pointerEvents: markerPointer }}
                >
                  <span
                    aria-hidden
                    className="gg-checkpoint-dot"
                    style={isSelected ? { width: 16, height: 16, background: 'var(--gg-pink)' } : undefined}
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
                  className="pointer-events-none absolute z-[9] -translate-x-1/2 whitespace-nowrap border-2 border-[var(--gg-edge)] bg-[var(--gg-deep)] px-2 py-[2px] font-mono text-[11px] font-bold uppercase tracking-[1px] text-white shadow-[2px_2px_0_var(--gg-shadow)]"
                  style={{ left, top: top - 38 }}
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
                    className="pointer-events-none absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap border-2 px-[7px] py-[2px] font-mono text-[11px] font-bold tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)]"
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
            <span className="pointer-events-none absolute inset-x-2 top-2 z-10 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-1.5 text-center font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[3px_3px_0_var(--gg-shadow)]">
              Kliknij miejsce, na które patrzysz w 360
            </span>
          )}
        </>
      )}
    />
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

/**
 * The route on this floor: walked part solid, the way ahead dashed and moving,
 * a number on every stop still to come and a marker on the goal. A route that
 * leaves the floor by the stairs simply stops at them; the floor buttons say
 * where it carries on.
 */
function RouteLine({
  route,
  panoramas,
  building,
  floor,
  toScreen,
  size,
}: {
  route: PlanRoute
  panoramas: readonly ExplorePanoramaDTO[]
  building: Building
  floor: Floor
  toScreen: (x: number, y: number) => { left: number; top: number }
  size: { w: number; h: number }
}) {
  const runs = routeRuns(route.path, route.stepIndex, panoramas, building, floor)
  const points = (run: readonly ExplorePanoramaDTO[]) =>
    run.map((p) => { const s = toScreen(p.x, p.y); return `${s.left.toFixed(1)},${s.top.toFixed(1)}` }).join(' ')
  const goal = route.goal && route.goal.building === building && route.goal.floor === floor
    ? toScreen(route.goal.x, route.goal.y)
    : null
  return (
    <>
      <svg aria-hidden className="pointer-events-none absolute left-0 top-0 z-[2] overflow-visible" width={size.w} height={size.h}>
        {runs.map((r) => (
          <g key={r.key}>
            <polyline points={points(r.stops)} className="gg-route-line-under" />
            <polyline points={points(r.stops)} className="gg-route-line" data-ahead={r.ahead || undefined} />
          </g>
        ))}
      </svg>
      {route.path.map((id, i) => {
        if (i <= route.stepIndex) return null
        const p = panoramas.find((x) => x.id === id)
        if (!p || p.building !== building || p.floor !== floor) return null
        const { left, top } = toScreen(p.x, p.y)
        return (
          <span key={`step-${id}`} aria-hidden className="gg-route-step z-[5]" style={{ left, top }}>
            {i}
          </span>
        )
      })}
      {goal && <span aria-hidden className="gg-route-goal z-[6]" style={{ left: goal.left, top: goal.top }} />}
    </>
  )
}
