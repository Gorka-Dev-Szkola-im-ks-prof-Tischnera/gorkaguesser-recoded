'use client'

import { useState, type CSSProperties } from 'react'
import FloorPlanCanvas, { type PlanPoint, type PressHandler, type ViewCommand } from '@/components/map/FloorPlanCanvas'
import { MAP_SIZE_PX, type Building, type Floor } from '@/lib/constants'
import type { PlanBox } from '@/lib/floorPlanMeta'
import type { ExplorePanoramaDTO, MapAreaDTO } from '@/lib/mapAreas'
import { placeLook } from './places'

/**
 * The admin's plan: rooms drawn and described over a floor, and the 360s they can be linked to. FloorPlanCanvas owns the view and the
 * gestures; this draws the rooms and the handles over it, in the same 2000 x 2000 space the game scores in.
 *
 * Drags of the editor (moving, resizing, drawing) are claimed through `onPressStart`, so they never turn into a pan, and the rooms stay
 * ordinary buttons.
 */

/** What a press on empty plan does. */
export type MapTool = 'select' | 'pin' | 'rect' | 'circle'

/** The part of a room that dragging changes. */
export type AreaGeometry = Pick<MapAreaDTO, 'x' | 'y' | 'width' | 'height' | 'radius'>

export interface AreaMapProps {
  building: Building
  floor: Floor
  areas: MapAreaDTO[]
  panoramas?: ExplorePanoramaDTO[]
  selectedId?: number | null
  /** The 360 the room on the form is linked to. */
  selectedPanoramaId?: number | null
  onSelect?: (area: MapAreaDTO) => void
  onSelectPanorama?: (panorama: ExplorePanoramaDTO) => void
  tool?: MapTool
  /** A clean tap on empty plan, with the tool that was active. */
  onPlace?: (x: number, y: number, tool: Exclude<MapTool, 'select'>) => void
  /** A box dragged out with the `rect` tool: its middle and its size. */
  onDrawRect?: (x: number, y: number, width: number, height: number) => void
  /** The selected room was dragged, or one of its handles was. */
  onChangeGeometry?: (id: number, patch: Partial<AreaGeometry>) => void
  /** One line in the plan's corner. */
  hint?: string
  className?: string
}

/** Bounds the API accepts, so a handle can never drag a room into a 400. */
const RECT_MIN = 20
const RECT_MAX = 1200
const RADIUS_MIN = 15
const RADIUS_MAX = 400
/** Zoomed out, a real room can shrink below the size of a fingertip, and one nobody can press is one nobody can edit. */
const LEAST_PX = 22
/** A name needs a room at least this wide on the screen. */
const NAME_PX = 34

type RectHandle = 'nw' | 'ne' | 'sw' | 'se'
type Handle = RectHandle | 'r'

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** The box around everything on a floor, with a margin, or null for an empty one. */
function boxAround(areas: readonly MapAreaDTO[], spots: readonly ExplorePanoramaDTO[]): PlanBox | null {
  const half = (a: MapAreaDTO) => (a.shape === 'rect' ? [a.width / 2, a.height / 2] : a.shape === 'circle' ? [a.radius, a.radius] : [0, 0])
  const all = [...areas.map((a) => ({ x: a.x, y: a.y, half: half(a) })), ...spots.map((p) => ({ x: p.x, y: p.y, half: [0, 0] }))]
  if (!all.length) return null
  const margin = 140
  return [
    Math.min(...all.map((a) => a.x - a.half[0])) - margin,
    Math.min(...all.map((a) => a.y - a.half[1])) - margin,
    Math.max(...all.map((a) => a.x + a.half[0])) + margin,
    Math.max(...all.map((a) => a.y + a.half[1])) + margin,
  ]
}

export default function AreaMap({ building, floor, areas, panoramas = [], selectedId = null, selectedPanoramaId = null, onSelect, onSelectPanorama, tool = 'select', onPlace, onDrawRect, onChangeGeometry, hint, className }: AreaMapProps) {
  /** The box being dragged out with the rect tool. */
  const [draw, setDraw] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
  const here = areas.filter((a) => a.building === building && a.floor === floor)
  const spots = panoramas.filter((p) => p.building === building && p.floor === floor)
  const selectedArea = selectedId === null ? null : areas.find((a) => a.id === selectedId) ?? null
  const inHand = selectedArea && here.includes(selectedArea) ? selectedArea : null

  /* A floor that is switched to is framed, and a 360 that gets linked comes into view. Adjusted while rendering, so the plan never shows the
     new floor through the old window. */
  const [command, setCommand] = useState<ViewCommand | null>(null)
  const [framed, setFramed] = useState<string | null>(null)
  const [centred, setCentred] = useState<number | null>(null)
  const place = `${building} ${floor}`
  if (place !== framed) {
    const box = boxAround(here, spots)
    setFramed(place)
    setCentred(selectedPanoramaId)
    setCommand((c) => ({ ...(box ? { type: 'frame', box, minSpan: 700 } : { type: 'reset' }), glide: framed !== null, seq: (c?.seq ?? 0) + 1 }))
  } else if (selectedPanoramaId !== centred) {
    const spot = spots.find((p) => p.id === selectedPanoramaId)
    setCentred(selectedPanoramaId)
    if (spot) setCommand((c) => ({ type: 'centre', x: spot.x, y: spot.y, minZoom: 1.6, onlyIfOutside: 0.2, seq: (c?.seq ?? 0) + 1 }))
  }

  /** Editor drags: a handle resizes, the selected area moves, the rect tool draws. */
  function claimPress({ plan, target }: { plan: { x: number; y: number }; target: HTMLElement }): PressHandler | null {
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

  function tap(p: PlanPoint, { target }: { target: HTMLElement }) {
    // a tap on a room or a dot is that button's click
    if (tool === 'select' || tool === 'rect' || target.closest('button')) return
    onPlace?.(Math.round(p.x), Math.round(p.y), tool)
  }

  return (
    <FloorPlanCanvas
      building={building}
      floor={floor}
      viewCommand={command}
      onTap={tap}
      onPressStart={claimPress}
      cursor={tool === 'select' ? 'grab' : 'crosshair'}
      legend={false}
      labels={false}
      className={className}
      corner={hint && <span className="zhint">{hint}</span>}
      overlay={({ toScreen, k }) => (
        <>
          {here.filter((a) => a.shape !== 'pin').map((a) => {
            const { w, h } = sizeOn(a, k)
            return (
              <button key={a.id} type="button" data-area-id={a.id} title={a.name} aria-label={a.name} aria-pressed={a.id === selectedId} onClick={() => onSelect?.(a)} className={`wp10-area ${a.shape} ${a.isPublished ? '' : 'draft'}`} style={{ ...toScreen(a.x, a.y), width: w, height: h, '--rc': placeLook({ type: a.roomType }).tape } as CSSProperties} />
            )
          })}
          {here.filter((a) => a.shape !== 'pin' && (a.id === selectedId || sizeOn(a, k).w >= NAME_PX)).map((a) => {
            const at = toScreen(a.x, a.y)
            const wide = Math.max(sizeOn(a, k).w - 8, 92)
            // a room's own 360 often stands in its middle, where the name is: the name then goes over the dot
            const dot = spots.map((p) => toScreen(p.x, p.y)).find((d) => Math.abs(d.left - at.left) < wide / 2 && Math.abs(d.top - at.top) < 14)
            return <span key={a.id} aria-hidden className={`wp10-areaname ${dot ? 'over' : ''}`} style={{ left: at.left, top: dot ? dot.top - 11 : at.top, maxWidth: wide }}>{a.name}</span>
          })}
          {spots.map((p) => <button key={p.id} type="button" title={p.name} aria-label={`Widok 360: ${p.name}`} aria-pressed={p.id === selectedPanoramaId} onClick={() => onSelectPanorama?.(p)} className="wp10-stand" style={toScreen(p.x, p.y)}><i /></button>)}
          {here.filter((a) => a.shape === 'pin').map((a) => (
            <button key={a.id} type="button" data-area-id={a.id} title={a.name} aria-label={a.name} aria-pressed={a.id === selectedId} onClick={() => onSelect?.(a)} className={`wp10-areapin ${a.isPublished ? '' : 'draft'}`} style={toScreen(a.x, a.y)}>
              <span aria-hidden className="ic ic-pin" /><b>{a.name}</b>
            </button>
          ))}
          {inHand && onChangeGeometry && handlesOf(inHand, k).map(({ id, dx, dy }) => {
            const { left, top } = toScreen(inHand.x, inHand.y)
            return <span key={id} data-handle={id} role="presentation" className={`wp10-handle ${id}`} style={{ left: left + dx, top: top + dy }} />
          })}
          {draw && (() => {
            const [a, b] = [toScreen(Math.min(draw.x0, draw.x1), Math.min(draw.y0, draw.y1)), toScreen(Math.max(draw.x0, draw.x1), Math.max(draw.y0, draw.y1))]
            return <span aria-hidden className="wp10-draw" style={{ ...a, width: b.left - a.left, height: b.top - a.top }} />
          })()}
        </>
      )}
    />
  )
}

/** How big a room is on the screen. */
function sizeOn(a: MapAreaDTO, k: number): { w: number; h: number } {
  const rect = a.shape === 'rect'
  return { w: Math.max(LEAST_PX, (rect ? a.width : a.radius * 2) * k), h: Math.max(LEAST_PX, (rect ? a.height : a.radius * 2) * k) }
}

/** The corners of a box or the edge of a circle, from its middle. A pin has none. */
function handlesOf(a: MapAreaDTO, k: number): { id: Handle; dx: number; dy: number }[] {
  if (a.shape === 'pin') return []
  if (a.shape === 'circle') return [{ id: 'r', dx: a.radius * k, dy: 0 }]
  const [w, h] = [(a.width * k) / 2, (a.height * k) / 2]
  return [{ id: 'nw', dx: -w, dy: -h }, { id: 'ne', dx: w, dy: -h }, { id: 'sw', dx: -w, dy: h }, { id: 'se', dx: w, dy: h }]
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
