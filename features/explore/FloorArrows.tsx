'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { angleDelta } from '@/lib/mapAreas'
import type { LinkKind } from '@/lib/panoramaLinkTypes'
import type { PanoramaInstance } from '@/features/game/PanoramaViewer'

/**
 * The way on: chevrons lying on the floor of the 360, one per place you can
 * walk to, each with its name under it ("Korytarz", "Sala 12", "Schody na P2").
 *
 * ── Where each one lies ─────────────────────────────────────────────────────
 * At its spot in the photo: the yaw and pitch an admin placed by hand in the
 * Połączenia tool, or `northYaw + bearing` at the default floor pitch. The
 * spot is projected through the viewer's own camera on every frame it renders,
 * so a chevron stays glued to the floor while you drag, and it is turned to
 * point into the distance along its own line of sight: the screen direction
 * from its spot to a spot a little further along the same yaw.
 *
 * An arrow that is out of view (behind you, or below the frame while you
 * look up) becomes a tab on the nearest edge, pointing the way to turn. It
 * keeps its label and stays a button, so every way on can always be read,
 * tapped, and reached with Tab.
 *
 * ── Keys ────────────────────────────────────────────────────────────────────
 * Tab reaches every arrow; Enter or Space walks. With one focused, Left and
 * Right move to the next arrow round the circle (and the camera turns to an
 * arrow that is off screen). They are taken before the sphere sees them, so the
 * view does not spin at the same time. A step taken from the keyboard lands
 * with the focus on the next arrow to take, so Enter, Enter walks a route.
 *
 * ── No React per frame ──────────────────────────────────────────────────────
 * The listener writes each button's transform and a data attribute directly;
 * a drag costs style writes, never a render. Nothing here animates on its own:
 * the arrows are where the camera is, and the one pulse (the next step of a
 * route) is a CSS animation in explore.css that reduced motion stills.
 */

export interface FloorArrow {
  key: string
  label: string
  kind: LinkKind
  /** Spot in this sphere, radians. */
  yaw: number
  pitch: number
  /** A fallback arrow rather than a stored link: drawn dashed, read out as automatic. */
  auto: boolean
  meters: number
  /** The next step of the route you are following. */
  next: boolean
}

interface FloorArrowsProps {
  viewer: PanoramaInstance | null
  arrows: FloorArrow[]
  /** The arrow being walked through, held lit until the next sphere is in. */
  busyKey: string | null
  /** `keyboard`: the click came from Enter or Space, not a pointer. */
  onWalk: (key: string, keyboard: boolean) => void
  /** Hovered or focused (null when left): a good moment to load where it leads. */
  onWarm?: (key: string | null) => void
  /** Bring an arrow that is off screen into view. */
  onFace?: (key: string) => void
  /**
   * The step was taken from the keyboard: once laid out, focus the arrow to
   * take next (the route's, else the one straight ahead), so Enter keeps
   * walking instead of the focus dropping to the page.
   */
  takeFocus?: boolean
  onFocusTaken?: () => void
}

interface Projector {
  sphericalCoordsToViewerCoords: (p: { yaw: number; pitch: number }) => { x: number; y: number }
  isPointVisible: (p: { yaw: number; pitch: number }) => boolean
}

function cameraOf(viewer: PanoramaInstance | null) {
  if (!viewer) return null
  try {
    const v = viewer as unknown as { dataHelper?: Projector; state?: { hFov?: number } }
    if (!v.dataHelper) return null
    return { ...viewer.getPosition(), hFov: ((v.state?.hFov ?? 80) * Math.PI) / 180, dh: v.dataHelper }
  } catch {
    return null // torn down mid-frame
  }
}

/** Keep a floor chevron and its label fully on screen. */
const EDGE_X = 48
const TOP_Y = 52
const BOTTOM_Y = 92
/** Two chevrons nearer than this are pulled apart. */
const CROWD_PX = 64
/** Edge tabs stack this far apart. */
const TAB_GAP = 62

export default function FloorArrows({ viewer, arrows, busyKey, onWalk, onWarm, onFace, takeFocus = false, onFocusTaken }: FloorArrowsProps) {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const buttons = useRef(new Map<string, HTMLButtonElement>())

  /** Places every arrow for the camera as it is now. Writes styles only. */
  const layout = useCallback(() => {
    const stage = stageRef.current
    const cam = cameraOf(viewer)
    if (!stage || !cam) return
    const w = stage.clientWidth
    const h = stage.clientHeight
    if (w === 0 || h === 0) return

    const onFloor: Array<{ el: HTMLButtonElement; x: number; y: number }> = []
    const tabs: Record<'left' | 'right' | 'bottom', Array<{ el: HTMLButtonElement; delta: number }>> = { left: [], right: [], bottom: [] }

    for (const a of arrows) {
      const el = buttons.current.get(a.key)
      if (!el) continue
      const spot = { yaw: a.yaw, pitch: a.pitch }
      let placed = false
      try {
        if (cam.dh.isPointVisible(spot)) {
          const p = cam.dh.sphericalCoordsToViewerCoords(spot)
          // A spot further along the same line of sight, nearer the horizon:
          // the screen direction to it is "away from you" on the floor.
          const q = cam.dh.sphericalCoordsToViewerCoords({ yaw: a.yaw, pitch: a.pitch * 0.8 })
          const dir = Math.atan2(q.x - p.x, -(q.y - p.y))
          el.style.setProperty('--dir', `${Number.isFinite(dir) ? dir : 0}rad`)
          onFloor.push({ el, x: p.x, y: p.y })
          placed = true
        }
      } catch { /* not ready */ }
      if (placed) continue
      const delta = angleDelta(cam.yaw, a.yaw)
      // In front but below the frame (looking up): a tab on the bottom edge,
      // under where it is. Otherwise the side you would turn to.
      if (Math.abs(delta) < cam.hFov / 2) tabs.bottom.push({ el, delta })
      else tabs[delta < 0 ? 'left' : 'right'].push({ el, delta })
    }

    // Two chevrons on top of each other (a door and the stairs beyond it):
    // the second steps down so both labels read.
    onFloor.sort((a, b) => a.x - b.x)
    for (let i = 1; i < onFloor.length; i++) {
      const prev = onFloor[i - 1]
      const cur = onFloor[i]
      if (Math.abs(cur.x - prev.x) < CROWD_PX && Math.abs(cur.y - prev.y) < CROWD_PX) cur.y = prev.y + CROWD_PX
    }
    for (const { el, x, y } of onFloor) {
      const cx = Math.min(w - EDGE_X, Math.max(EDGE_X, x))
      const cy = Math.min(h - BOTTOM_Y, Math.max(TOP_Y, y))
      el.dataset.place = 'floor'
      delete el.dataset.side
      el.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`
    }

    const half = cam.hFov / 2
    tabs.bottom.sort((a, b) => a.delta - b.delta).forEach(({ el, delta }, i) => {
      const x = w / 2 + (delta / half) * (w / 2 - EDGE_X)
      el.dataset.place = 'edge'
      el.dataset.side = 'bottom'
      el.style.setProperty('--dir', `${Math.PI}rad`)
      el.style.transform = `translate3d(${Math.min(w - EDGE_X, Math.max(EDGE_X, x)).toFixed(1)}px, ${(h - 40 - (i % 2) * 12).toFixed(1)}px, 0)`
    })
    for (const side of ['left', 'right'] as const) {
      tabs[side].sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta)).forEach(({ el }, i) => {
        el.dataset.place = 'edge'
        el.dataset.side = side
        el.style.setProperty('--dir', side === 'left' ? `${-Math.PI / 2}rad` : `${Math.PI / 2}rad`)
        const y = Math.min(h - 60, h * 0.5 + i * TAB_GAP)
        el.style.transform = `translate3d(${side === 'left' ? 34 : w - 34}px, ${y.toFixed(1)}px, 0)`
      })
    }
    stage.dataset.ready = ''
  }, [viewer, arrows])

  useEffect(() => {
    if (!viewer) return
    viewer.addEventListener('render', layout)
    viewer.addEventListener('size-updated', layout)
    return () => {
      viewer.removeEventListener('render', layout)
      viewer.removeEventListener('size-updated', layout)
    }
  }, [viewer, layout])

  // New arrows after a step: place them for the camera as it is now, before
  // the first paint, so none flashes in the corner.
  useLayoutEffect(() => { layout() }, [layout])

  // A keyboard walk keeps its focus: on the route's next arrow, else on the
  // one nearest straight ahead. After the layout, so it is the arrow on the
  // floor that takes it and not an edge tab (which would turn the camera).
  // Not while a step is under way: these are still the last sphere's arrows,
  // disabled, so focusing one fails and would use up the hand-off before the
  // next sphere's arrows arrive (the focus then fell to the page).
  useEffect(() => {
    if (!takeFocus || arrows.length === 0 || busyKey !== null) return
    const cam = cameraOf(viewer)
    const onFloor = arrows.filter((a) => buttons.current.get(a.key)?.dataset.place === 'floor')
    const pool = onFloor.length > 0 ? onFloor : arrows
    const pick = pool.find((a) => a.next) ?? [...pool].sort((a, b) =>
      cam ? Math.abs(angleDelta(cam.yaw, a.yaw)) - Math.abs(angleDelta(cam.yaw, b.yaw)) : 0)[0]
    buttons.current.get(pick.key)?.focus({ preventScroll: true })
    onFocusTaken?.()
  }, [takeFocus, arrows, viewer, onFocusTaken, busyKey])

  /** Left and Right go round the circle, in the order you would turn to them. */
  const roam = useCallback((e: KeyboardEvent<HTMLButtonElement>, key: string) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    // Taken before the sphere's own key handler, which then leaves the view be.
    e.preventDefault()
    e.stopPropagation()
    const cam = cameraOf(viewer)
    const order = [...arrows].sort((a, b) =>
      cam ? angleDelta(cam.yaw, a.yaw) - angleDelta(cam.yaw, b.yaw) : a.yaw - b.yaw)
    const i = order.findIndex((a) => a.key === key)
    const next = order[(i + (e.key === 'ArrowRight' ? 1 : -1) + order.length) % order.length]
    buttons.current.get(next.key)?.focus()
  }, [viewer, arrows])

  if (arrows.length === 0) return null

  return (
    <div
      ref={stageRef}
      role="group"
      aria-label="Dokąd możesz iść. Strzałki w lewo i w prawo przechodzą między kierunkami."
      className="gg-walk-stage"
      data-busy={busyKey !== null || undefined}
    >
      {arrows.map((a) => (
        <button
          key={a.key}
          ref={(el) => {
            if (el) buttons.current.set(a.key, el)
            else buttons.current.delete(a.key)
          }}
          type="button"
          className="gg-walk-arrow"
          data-kind={a.kind}
          data-auto={a.auto || undefined}
          data-next={a.next || undefined}
          data-lit={a.key === busyKey || undefined}
          disabled={busyKey !== null}
          aria-label={`${a.next ? 'Następny krok trasy. ' : ''}Idź: ${a.label}, ${a.meters} m${a.auto ? ', strzałka automatyczna' : ''}`}
          onClick={(e) => onWalk(a.key, e.detail === 0)}
          onPointerEnter={() => onWarm?.(a.key)}
          onPointerLeave={() => onWarm?.(null)}
          onFocus={(e) => {
            onWarm?.(a.key)
            if (e.currentTarget.dataset.place === 'edge') onFace?.(a.key)
          }}
          onBlur={() => onWarm?.(null)}
          onKeyDown={(e) => roam(e, a.key)}
        >
          <span className="gg-walk-glyph" aria-hidden>
            <Chevron kind={a.kind} />
          </span>
          <span className="gg-walk-label" aria-hidden>
            <KindIcon kind={a.kind} />
            <span className="gg-walk-name">{a.label}</span>
            {a.auto && <span className="gg-walk-auto">auto</span>}
          </span>
        </button>
      ))}
    </div>
  )
}

/** The chevron: one for the flat, two stacked for a flight of stairs. */
function Chevron({ kind }: { kind: LinkKind }) {
  const path = 'M50 10 L92 58 L68 58 L50 37 L32 58 L8 58 Z'
  const stairs = kind === 'stairs_up' || kind === 'stairs_down'
  return (
    <svg viewBox="0 0 100 100" className="gg-walk-svg" aria-hidden>
      <g transform={stairs ? 'translate(0 -6)' : 'translate(0 12)'}>
        <path d={path} className="gg-walk-shadow" transform="translate(0 7)" />
        <path d={path} className="gg-walk-chevron" />
        {stairs && (
          <>
            <path d={path} className="gg-walk-shadow" transform="translate(0 41)" />
            <path d={path} className="gg-walk-chevron" transform="translate(0 34)" />
          </>
        )}
      </g>
    </svg>
  )
}

/** What kind of way it is, as a small glyph in the label. Nothing for a plain walk. */
function KindIcon({ kind }: { kind: LinkKind }) {
  if (kind === 'walk') return null
  if (kind === 'door') {
    return (
      <svg viewBox="0 0 16 16" className="gg-walk-icon" aria-hidden>
        <path d="M3 15V2h7v13M10 3l4 1.5V15H3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="8" cy="9" r="1" fill="currentColor" />
      </svg>
    )
  }
  const up = kind === 'stairs_up'
  return (
    <svg viewBox="0 0 16 16" className="gg-walk-icon" aria-hidden>
      <path d="M1 14h4v-4h4V6h4V2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d={up ? 'M11 9l3-3 3 3' : 'M11 6l3 3 3-3'} transform="translate(-3 4)" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}
