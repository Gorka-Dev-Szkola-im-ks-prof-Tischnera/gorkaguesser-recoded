'use client'

import { useEffect, useRef, useState } from 'react'
import type { PanoramaInstance } from '@/features/game/PanoramaViewer'
import { LINK_DEFAULT_PITCH, type LinkArrowDTO } from '@/lib/panoramaLinkTypes'
import { KindIcon } from './KindIcon'

export interface Spot {
  yaw: number
  pitch: number
}

/** Where arrows were moved to. Null means back to the computed spot. */
export type Draft = ReadonlyMap<number, Spot | null>

/** The viewer's own projection. Its types do not say it, but it is part of its API. */
interface DataHelper {
  sphericalCoordsToViewerCoords: (p: Spot) => { x: number; y: number }
  viewerCoordsToSphericalCoords: (p: { x: number; y: number }) => Spot
  isPointVisible: (p: Spot) => boolean
}

const helperOf = (viewer: PanoramaInstance) => (viewer as unknown as { dataHelper?: DataHelper }).dataHelper ?? null

const NUDGE = Math.PI / 180
const TWO_PI = Math.PI * 2
export const norm = (r: number) => ((r % TWO_PI) + TWO_PI) % TWO_PI

/**
 * The spot an arrow is drawn at: the draft, else the stored or computed one. The computed spot of a hand-placed arrow is not in the DTO, so it
 * is worked out from `northYaw` and the bearing.
 */
export function spotOf(a: LinkArrowDTO, draft: Draft, northYaw: number | null): Spot | null {
  const moved = draft.get(a.linkId)
  if (moved) return moved
  if (moved === null && a.manual) return northYaw === null ? null : { yaw: norm(northYaw + a.bearing), pitch: LINK_DEFAULT_PITCH }
  return a.yaw === null ? null : { yaw: a.yaw, pitch: a.pitch ?? LINK_DEFAULT_PITCH }
}

/**
 * The arrows over the sphere: HTML placed with the viewer's own projection and moved only by the pointer or the keys. The sphere is a sibling,
 * so a turn of the camera draws only this again.
 */
export function ArrowLayer({ viewer, arrows, draft, northYaw, active, onActive, onMove, onKeysOnArrow }: {
  viewer: PanoramaInstance
  arrows: LinkArrowDTO[]
  draft: Draft
  northYaw: number | null
  active: number | null
  onActive: (id: number) => void
  onMove: (linkId: number, spot: Spot) => void
  /** the arrow keys belong to an arrow now, not to the camera */
  onKeysOnArrow: (on: boolean) => void
}) {
  const layer = useRef<HTMLDivElement>(null)
  const drag = useRef<{ linkId: number; pointerId: number; offX: number; offY: number } | null>(null)
  const [dragging, setDragging] = useState<number | null>(null)
  const [, setFrame] = useState(0)

  useEffect(() => {
    let raf = 0
    const bump = () => {
      raf ||= requestAnimationFrame(() => {
        raf = 0
        setFrame((f) => f + 1)
      })
    }
    const events = ['position-updated', 'zoom-updated', 'size-updated'] as const
    for (const e of events) viewer.addEventListener(e, bump)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      for (const e of events) viewer.removeEventListener(e, bump)
    }
  }, [viewer])

  const sphere = helperOf(viewer)
  if (!sphere) return null

  const inLayer = (e: { clientX: number; clientY: number }) => {
    const r = layer.current?.getBoundingClientRect()
    return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) }
  }
  /** Keeps a dragged arrow inside the view: one let go past the edge would be gone until the camera turns to it. */
  const inside = (pt: { x: number; y: number }) => ({
    x: Math.max(2, Math.min((layer.current?.offsetWidth ?? 0) - 2, pt.x)),
    y: Math.max(2, Math.min((layer.current?.offsetHeight ?? 0) - 2, pt.y)),
  })

  return (
    <div ref={layer} className="wp13-arrows">
      {arrows.map((a) => {
        const spot = spotOf(a, draft, northYaw)
        if (!spot) return null
        let visible = false
        let pt = { x: 0, y: 0 }
        try {
          visible = sphere.isPointVisible(spot)
          pt = sphere.sphericalCoordsToViewerCoords(spot)
        } catch { /* torn down */ }
        if (!visible && dragging !== a.linkId) return null
        const manual = draft.has(a.linkId) ? draft.get(a.linkId) !== null : a.manual
        return (
          <button
            key={a.linkId}
            type="button"
            className={`wp13-arrow ${manual ? 'manual' : ''} ${active === a.linkId ? 'on' : ''} ${dragging === a.linkId ? 'held' : ''}`}
            // The middle of the sign is the spot; the label hangs under it.
            style={{ transform: `translate(calc(${pt.x}px - 50%), ${pt.y - 22}px)` }}
            aria-label={`Strzałka: ${a.label}. Strzałki na klawiaturze ją przesuwają, z Shiftem szybciej.`}
            onFocus={() => {
              onActive(a.linkId)
              onKeysOnArrow(true)
            }}
            onBlur={() => onKeysOnArrow(false)}
            onPointerDown={(e) => {
              e.preventDefault()
              e.stopPropagation()
              const at = inLayer(e)
              drag.current = { linkId: a.linkId, pointerId: e.pointerId, offX: pt.x - at.x, offY: pt.y - at.y }
              e.currentTarget.setPointerCapture(e.pointerId)
              onActive(a.linkId)
              setDragging(a.linkId)
            }}
            onPointerMove={(e) => {
              const d = drag.current
              if (d?.pointerId !== e.pointerId) return
              const at = inLayer(e)
              try {
                onMove(d.linkId, sphere.viewerCoordsToSphericalCoords(inside({ x: at.x + d.offX, y: at.y + d.offY })))
              } catch { /* off the sphere */ }
            }}
            onLostPointerCapture={() => {
              drag.current = null
              setDragging(null)
            }}
            onKeyDown={(e) => {
              const step = NUDGE * (e.shiftKey ? 5 : 1)
              const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key]
              if (!by) return
              e.preventDefault()
              onMove(a.linkId, { yaw: spot.yaw + by[0], pitch: spot.pitch + by[1] })
            }}
          >
            <span className="wp13-sign"><KindIcon kind={a.kind} /></span>
            <span className="wp13-tag">{a.label}</span>
          </button>
        )
      })}
    </div>
  )
}
