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

/* eslint-disable @next/next/no-img-element -- the floor plan is a fixed asset
   from /public; next/image would add a request and a layout pass for nothing. */

/**
 * A pan/zoom floor plan that draws named areas and the 360s you can stand in.
 *
 * ── Why not reuse FloorPlanMap ──────────────────────────────────────────────
 * `features/game/FloorPlanMap.tsx` is 575 lines built around one job: place a
 * single guess pin and compare it to an answer. Its state (`hasGuessed`,
 * `result`, the submit button, the pin pair, the connecting line) is guess
 * semantics all the way down. Teaching it to also render N circles, select one,
 * drag a radius and stay read-only would mean threading a second mode through
 * every one of those, in the file the whole game's scoring UI depends on.
 *
 * So this is a second, much smaller map — but it shares the things that must not
 * diverge: the floor-plan images, the natural-pixel coordinate space
 * (`MAP_SIZE_PX`), and the floor/building vocabulary, all imported from
 * `lib/constants`. Coordinates written here mean exactly what they mean in the
 * game.
 */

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
  /** Highlighted without being selected — used by the tour. */
  focusId?: number | null
  selectedPanoramaId?: number | null
  onSelect?: (area: MapAreaDTO) => void
  onSelectPanorama?: (panorama: ExplorePanoramaDTO) => void
  /** Editor only: a tap on empty map, in natural pixels. */
  onPlace?: (x: number, y: number) => void
  className?: string
}

const MIN_SCALE = 0.4
const MAX_SCALE = 4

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
  onPlace,
  className = '',
}: AreaMapProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [size, setSize] = useState({ w: 0, h: 0 })
  const drag = useRef<{ x: number; y: number; ox: number; oy: number; moved: boolean } | null>(null)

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

  /** Natural map pixels → screen px inside the container. */
  const base = size.w > 0 ? size.w / MAP_SIZE_PX : 0
  const toScreen = useCallback(
    (x: number, y: number) => ({
      left: x * base * scale + offset.x,
      top: y * base * scale + offset.y,
    }),
    [base, scale, offset],
  )

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y, moved: false }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) d.moved = true
    setOffset({ x: d.ox + dx, y: d.oy + dy })
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current
    drag.current = null
    try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* already gone */ }

    // A drag is a pan, not a placement — only a clean tap places an area.
    if (!d || d.moved || !onPlace || base === 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - rect.left - offset.x) / (base * scale)
    const y = (e.clientY - rect.top - offset.y) / (base * scale)
    if (x < 0 || y < 0 || x > MAP_SIZE_PX || y > MAP_SIZE_PX) return
    onPlace(Math.round(x), Math.round(y))
  }

  function handleWheel(e: React.WheelEvent<HTMLDivElement>) {
    const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale * (e.deltaY < 0 ? 1.12 : 0.89)))
    setScale(next)
  }

  const visible = areas.filter((a) => a.building === building && a.floor === floor)
  const visiblePanoramas = panoramas.filter((p) => p.building === building && p.floor === floor)

  return (
    <div
      ref={wrapRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onWheel={handleWheel}
      className={`relative touch-none overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] ${className}`}
      style={{ cursor: onPlace ? 'crosshair' : 'grab' }}
    >
      {src ? (
        <img
          src={src}
          alt={`Plan: ${floorLabel(building, floor)}`}
          draggable={false}
          className="pointer-events-none absolute origin-top-left select-none"
          style={{
            width: MAP_SIZE_PX * base * scale,
            height: MAP_SIZE_PX * base * scale,
            left: offset.x,
            top: offset.y,
            imageRendering: 'auto',
          }}
        />
      ) : (
        <div className="flex h-full items-center justify-center">
          <span className="gg-meta">Brak planu tego piętra</span>
        </div>
      )}

      {visible.map((area) => {
        const { left, top } = toScreen(area.x, area.y)
        const meta = ROOM_TYPE_META[area.roomType as RoomType] ?? ROOM_TYPE_META.other
        const isSelected = area.id === selectedId
        const isFocus = area.id === focusId
        const isRect = area.shape === 'rect'

        // 22px is the floor for both shapes: zoomed out, a real room can shrink
        // below the size of a fingertip, and an area nobody can tap is an area
        // nobody can read.
        const width = isRect
          ? Math.max(22, area.width * base * scale)
          : Math.max(22, area.radius * 2 * base * scale)
        const height = isRect
          ? Math.max(22, area.height * base * scale)
          : Math.max(22, area.radius * 2 * base * scale)

        return (
          <button
            key={area.id}
            type="button"
            title={area.name}
            onPointerUp={(e) => {
              // Stop the map's own handler treating this as a tap on empty map.
              e.stopPropagation()
              onSelect?.(area)
            }}
            className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center border-[3px] p-0 ${
              isRect ? 'rounded-[3px]' : 'rounded-full'
            } cursor-pointer`}
            style={{
              left,
              top,
              width,
              height,
              borderColor: isSelected || isFocus ? 'var(--gg-pink)' : 'var(--gg-edge)',
              background: meta.colour,
              opacity: isFocus ? 0.95 : 0.62,
              boxShadow: isFocus ? '0 0 0 4px rgb(255 61 154 / 0.35)' : undefined,
            }}
          >
            <span
              className="pointer-events-none block truncate px-1 font-mono text-[9px] font-bold uppercase tracking-[1px]"
              style={{ color: meta.ink }}
            >
              {area.name}
            </span>
          </button>
        )
      })}

      {/* The 360s. Drawn after the areas so a pin standing inside a room is
          still tappable, and at a fixed size so they stay findable zoomed out. */}
      {visiblePanoramas.map((p) => {
        const { left, top } = toScreen(p.x, p.y)
        const isSelected = p.id === selectedPanoramaId
        return (
          <button
            key={`pano-${p.id}`}
            type="button"
            title={p.name}
            onPointerUp={(e) => {
              e.stopPropagation()
              onSelectPanorama?.(p)
            }}
            className="absolute grid -translate-x-1/2 -translate-y-full cursor-pointer place-items-center border-0 bg-transparent p-0"
            style={{ left, top, width: 30, height: 34, zIndex: isSelected ? 3 : 2 }}
          >
            <img
              src={ggArt('explorePin')}
              alt=""
              aria-hidden
              draggable={false}
              className="pointer-events-none w-[30px] select-none"
              style={{
                filter: isSelected
                  ? 'drop-shadow(0 0 0 var(--gg-pink)) drop-shadow(0 3px 3px rgb(0 0 0 / 0.5))'
                  : 'drop-shadow(0 3px 3px rgb(0 0 0 / 0.45))',
                transform: isSelected ? 'scale(1.25)' : undefined,
                transformOrigin: 'bottom center',
              }}
            />
          </button>
        )
      })}

      {/* Zoom controls — a phone has no wheel. */}
      <div className="absolute bottom-2 right-2 flex flex-col gap-1">
        {([['+', 1.25], ['−', 0.8]] as const).map(([label, factor]) => (
          <button
            key={label}
            type="button"
            onPointerUp={(e) => {
              e.stopPropagation()
              setScale((s) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s * factor)))
            }}
            className="h-8 w-8 cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] font-num text-[15px] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]"
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onPointerUp={(e) => {
            e.stopPropagation()
            setScale(1)
            setOffset({ x: 0, y: 0 })
          }}
          className="h-8 w-8 cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] font-mono text-[9px] font-bold text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]"
        >
          RESET
        </button>
      </div>
    </div>
  )
}
