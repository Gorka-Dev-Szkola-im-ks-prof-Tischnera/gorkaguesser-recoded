'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import type { PanoramaInstance } from '@/features/game/PanoramaViewer'
import { angleDelta } from '@/lib/mapAreas'
import { isStairs } from '@/lib/panoramaLinkTypes'
import { metres, type WalkArrow } from './walkGraph'

/**
 * The way on: arrows lying on the floor of the 360, one for each place you can walk to, with its name over it ("Korytarz · 6 m").
 *
 * Each lies at its spot in the photo (set by hand in Połączenia, or worked out from the plan) and points into the distance. The spot goes
 * through the viewer's own camera on every frame it draws, so an arrow stays on the floor while you drag. One that is out of view (behind
 * you, or below while you look up) becomes a small tab on the nearest edge that shows which way to turn; it keeps its name and stays a button.
 *
 * Tab reaches every arrow and Enter walks. With one focused, left and right go to the next one round the circle, and the camera turns to one
 * that is off the screen. A step taken from the keyboard lands on the next arrow to take, so Enter, Enter walks a route.
 *
 * Nothing here renders per frame: the listener writes each button's place straight into its style. No filters on these, for slow phones.
 */

export interface FloorArrow extends WalkArrow {
  yaw: number
  /** the next step of the route, or the way back to the last one */
  role: 'next' | 'back' | null
}

interface Projector {
  sphericalCoordsToViewerCoords: (p: { yaw: number; pitch: number }) => { x: number; y: number }
  isPointVisible: (p: { yaw: number; pitch: number }) => boolean
}

function cameraOf(viewer: PanoramaInstance | null) {
  if (!viewer) return null
  try {
    const { dataHelper, state } = viewer as unknown as { dataHelper?: Projector; state?: { hFov?: number; size?: { width: number } } }
    if (!dataHelper) return null
    return { ...viewer.getPosition(), hFov: ((state?.hFov ?? 80) * Math.PI) / 180, width: state?.size?.width ?? 0, eye: dataHelper }
  } catch {
    return null // torn down in the middle of a frame
  }
}

/** How flat an arrow lies (the `rotateX` of `.xach` in puzzle.css): its turn on the floor is not its turn on the screen. */
const LIE = Math.cos((52 * Math.PI) / 180)
const turnOnFloor = (dir: number) => Math.atan2(Math.sin(dir) * LIE, Math.cos(dir))

/** Two arrows nearer than this are pulled apart; tabs on an edge stand this far apart. */
const CROWD = 78
const TAB_GAP = 58

/** The nearest free height for an arrow: its own, else below the ones it would cover, else above them. */
function freeHeight(y: number, taken: readonly number[], high: number, low: number): number {
  for (const way of [CROWD, -CROWD]) {
    let at = y
    while (at >= high && at <= low) {
      const hit = taken.find((t) => Math.abs(t - at) < CROWD)
      if (hit === undefined) return at
      at = hit + way
    }
  }
  return y
}

/** What a screen reader says for a way on. */
export const wayName = (a: WalkArrow, role: FloorArrow['role']) =>
  role === 'back' ? 'Idź: z powrotem' : `${role === 'next' ? 'Następny krok trasy. ' : ''}Idź: ${a.label}, ${metres(a.distance)} m${a.auto ? ', strzałka automatyczna' : ''}`

export function FloorArrows({
  viewer,
  arrows,
  busy,
  room,
  notes,
  onWalk,
  onWarm,
  onFace,
  takeFocus,
  onFocusTaken,
}: {
  viewer: PanoramaInstance | null
  arrows: readonly FloorArrow[]
  /** the arrow being walked along, held lit until the next photo is in */
  busy: string | null
  /** what lies over the photo, in the layout's pixels: a strip along the top, one along the bottom, and the small plan in the corner at the bottom left. Arrows keep off it. */
  room: { top: number; bottom: number; cornerW: number; cornerH: number }
  /** say which arrows were only worked out from the plan: for whoever sets them by hand */
  notes: boolean
  /** `keyboard`: Enter or Space, not a pointer */
  onWalk: (a: FloorArrow, keyboard: boolean) => void
  /** pointed at or focused, or null when left */
  onWarm: (key: string | null) => void
  onFace: (a: FloorArrow) => void
  /** the step here came from the keyboard */
  takeFocus: boolean
  onFocusTaken: () => void
}) {
  const stage = useRef<HTMLDivElement>(null)
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const { top, bottom, cornerW, cornerH } = room

  /** Puts every arrow where the camera sees it now. */
  const layout = useCallback(() => {
    const el = stage.current
    const cam = cameraOf(viewer)
    if (!el || !cam) return
    const [w, h] = [el.clientWidth, el.clientHeight]
    if (!w || !h) return
    // the viewer counts in the pixels of the window, this layer is zoomed with the layout
    const k = cam.width / w || 1

    const put = (b: HTMLButtonElement, place: 'floor' | 'left' | 'right' | 'bottom', x: number, y: number, dir: number) => {
      b.dataset.place = place
      b.style.setProperty('--dir', `${dir.toFixed(3)}rad`)
      b.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
    }
    const inside = (x: number, half: number) => Math.min(w - half, Math.max(half, x))
    const lowest = (x: number, half: number) => h - (x - half < cornerW ? cornerH : bottom)

    const floor: { b: HTMLButtonElement; x: number; y: number; half: number; dir: number; first: boolean }[] = []
    const off: Record<'left' | 'right' | 'bottom', { b: HTMLButtonElement; delta: number }[]> = { left: [], right: [], bottom: [] }
    for (const a of arrows) {
      const b = buttons.current.get(a.key)
      if (!b) continue
      const spot = { yaw: a.yaw, pitch: a.pitch }
      try {
        if (cam.eye.isPointVisible(spot)) {
          const p = cam.eye.sphericalCoordsToViewerCoords(spot)
          // a point further along the same line of sight: the way to it is "away from you" on the floor
          const q = cam.eye.sphericalCoordsToViewerCoords({ yaw: a.yaw, pitch: a.pitch * 0.8 })
          const dir = Math.atan2(q.x - p.x, p.y - q.y)
          const half = b.offsetWidth / 2 + 8
          const x = inside(p.x / k, half)
          floor.push({ b, x, y: Math.min(lowest(x, half), Math.max(top + 44, p.y / k)), half, dir: Number.isFinite(dir) ? turnOnFloor(dir) : 0, first: a.role === 'next' })
          continue
        }
      } catch {
        // not ready yet: it waits on an edge
      }
      const delta = angleDelta(cam.yaw, a.yaw)
      if (Math.abs(delta) < cam.hFov / 2) off.bottom.push({ b, delta })
      else off[delta < 0 ? 'left' : 'right'].push({ b, delta })
    }

    // a door and the stairs behind it: the next step keeps its place, the others give way, so every name can be read and every arrow pressed
    floor.sort((a, b) => Number(b.first) - Number(a.first) || a.y - b.y)
    floor.forEach((cur, i) => {
      const taken = floor.slice(0, i).filter((o) => Math.abs(o.x - cur.x) < o.half + cur.half).map((o) => o.y)
      cur.y = freeHeight(cur.y, taken, top + 44, lowest(cur.x, cur.half))
      put(cur.b, 'floor', cur.x, cur.y, cur.dir)
    })

    for (const { b, delta } of off.bottom) {
      const half = b.offsetWidth / 2 + 8
      const at = inside(w / 2 + (delta / cam.hFov) * w, half)
      put(b, 'bottom', at, lowest(at, half), Math.PI)
    }
    for (const side of ['left', 'right'] as const) {
      const [x, turn, low] = side === 'left' ? [10, -Math.PI / 2, cornerH] : [w - 10, Math.PI / 2, bottom]
      off[side]
        .sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta))
        .forEach(({ b }, i) => put(b, side, x, Math.min(h - low, Math.max(top + 30, h * 0.42) + i * TAB_GAP), turn))
    }
    el.dataset.ready = ''
  }, [viewer, arrows, top, bottom, cornerW, cornerH])

  useEffect(() => {
    if (!viewer) return
    viewer.addEventListener('render', layout)
    viewer.addEventListener('size-updated', layout)
    return () => {
      viewer.removeEventListener('render', layout)
      viewer.removeEventListener('size-updated', layout)
    }
  }, [viewer, layout])
  // new arrows after a step: in their places before the first paint, so none flashes in the corner
  useLayoutEffect(() => layout(), [layout])

  const ahead = useCallback((list: readonly FloorArrow[]) => {
    const yaw = cameraOf(viewer)?.yaw ?? 0
    return [...list].sort((a, b) => Math.abs(angleDelta(yaw, a.yaw)) - Math.abs(angleDelta(yaw, b.yaw)))[0]
  }, [viewer])

  // Not in the middle of a step: these are still the last photo's arrows, and disabled, so the focus would be lost.
  useEffect(() => {
    if (!takeFocus || !arrows.length || busy !== null) return
    const seen = arrows.filter((a) => buttons.current.get(a.key)?.dataset.place === 'floor')
    const to = arrows.find((a) => a.role === 'next') ?? ahead(seen.length ? seen : arrows)
    buttons.current.get(to.key)?.focus({ preventScroll: true })
    onFocusTaken()
  }, [takeFocus, arrows, ahead, onFocusTaken, busy])

  /** Left and right go round the circle, in the order you would turn to them. */
  function roam(e: KeyboardEvent<HTMLButtonElement>, key: string) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    // before the photo sees it and turns as well
    e.preventDefault()
    e.stopPropagation()
    const yaw = cameraOf(viewer)?.yaw ?? 0
    const order = [...arrows].sort((a, b) => angleDelta(yaw, a.yaw) - angleDelta(yaw, b.yaw))
    const i = order.findIndex((a) => a.key === key) + (e.key === 'ArrowRight' ? 1 : -1)
    buttons.current.get(order[(i + order.length) % order.length].key)?.focus()
  }

  return (
    <div ref={stage} role="group" aria-label="Dokąd możesz pójść. Strzałki w lewo i w prawo przechodzą między kierunkami." className="wp10-stage" data-busy={busy !== null || undefined}>
      {arrows.map((a) => (
        <button
          key={a.key}
          ref={(el) => {
            if (el) buttons.current.set(a.key, el)
            else buttons.current.delete(a.key)
          }}
          type="button"
          className={`xa ${a.role ?? ''} ${a.auto ? 'auto' : ''} ${a.key === busy ? 'lit' : ''}`}
          disabled={busy !== null}
          aria-label={wayName(a, a.role)}
          onClick={(e) => onWalk(a, e.detail === 0)}
          onPointerEnter={() => onWarm(a.key)}
          onPointerLeave={() => onWarm(null)}
          onFocus={(e) => {
            onWarm(a.key)
            if (e.currentTarget.dataset.place !== 'floor') onFace(a)
          }}
          onBlur={() => onWarm(null)}
          onKeyDown={(e) => roam(e, a.key)}
        >
          <span aria-hidden className="wp10-tape"><span className="tp">{a.role === 'back' ? 'Wróć' : `${a.label} · ${metres(a.distance)} m`}{notes && a.auto && ' · auto'}</span></span>
          <span aria-hidden className={`xach ${isStairs(a.kind) ? 'stairs' : ''}`}><i /></span>
        </button>
      ))}
    </div>
  )
}
