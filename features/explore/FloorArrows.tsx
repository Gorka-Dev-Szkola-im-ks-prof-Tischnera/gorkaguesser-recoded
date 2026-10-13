'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { angleDelta } from '@/lib/mapAreas'
import type { PanoramaInstance } from '@/features/game/PanoramaViewer'

/**
 * Street View's arrows: chevrons lying on the floor of the sphere, one for
 * every place you can walk to from here.
 *
 * ── How they sit on the floor ──────────────────────────────────────────────
 * The way Street View itself draws them, not true 3D geometry: a ring laid at
 * the bottom of the view and tipped back with a CSS perspective, turning
 * against the camera as you look around, so the chevron that points into the
 * photo is always the one at the top of the ring. True placement on the floor
 * would need the tripod's height in every photo, and the stylised ring reads
 * just as well while never drifting off screen.
 *
 * ── Why the camera is followed without React ───────────────────────────────
 * The ring has to turn on every frame of a drag. The listener writes two CSS
 * variables straight onto the ring instead of setting state, so a drag costs a
 * style recalculation and not a re-render of the viewer. The chevrons read the
 * variables in their own `transform`. Nothing here is an animation, so there is
 * nothing for reduced motion to stop: the ring is where the camera is.
 */

export interface FloorArrow {
  id: number
  /** The yaw inside the current sphere that looks at the neighbour. */
  yaw: number
  /** What to call it: the room it stands in, or the panorama's own name. */
  label: string
  meters: number
}

interface FloorArrowsProps {
  viewer: PanoramaInstance | null
  arrows: FloorArrow[]
  /** The arrow being walked through, held lit until the next sphere is in. */
  busyId: number | null
  onWalk: (id: number) => void
  /** Hovered or focused: a good moment to start loading where it leads. */
  onPreload?: (id: number) => void
  className?: string
}

/** Within this of the camera's heading an arrow counts as "ahead". */
const AHEAD = (32 * Math.PI) / 180
const DEG = 180 / Math.PI

/** How far back the ring is tipped for a camera pitch, and how it rides up or down. */
function ringPose(pitch: number): { tilt: number; lift: number; fade: number } {
  const p = pitch * DEG
  return {
    // Looking down, the floor faces you; looking level, it recedes.
    tilt: Math.min(74, Math.max(16, 64 + p * 0.75)),
    // Looking up, the floor sinks out of the bottom of the view.
    lift: p > 0 ? p * 3.2 : p * 1.2,
    fade: p <= 14 ? 1 : Math.max(0, 1 - (p - 14) / 18),
  }
}

/** The camera, or null while there is no live viewer to ask. */
function cameraOf(viewer: PanoramaInstance | null): { yaw: number; pitch: number } | null {
  if (!viewer) return null
  try {
    return viewer.getPosition()
  } catch {
    return null // torn down mid-frame
  }
}

export default function FloorArrows({ viewer, arrows, busyId, onWalk, onPreload, className = '' }: FloorArrowsProps) {
  const ringRef = useRef<HTMLDivElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const [hovered, setHovered] = useState<number | null>(null)

  /** Turns the ring to the camera. Writes styles only; never sets state. */
  const follow = useCallback(() => {
    const ring = ringRef.current
    const stage = stageRef.current
    const camera = cameraOf(viewer)
    if (!ring || !stage || !camera) return
    const pose = ringPose(camera.pitch)
    ring.style.setProperty('--cam', String(camera.yaw))
    ring.style.setProperty('--tilt', `${pose.tilt}deg`)
    stage.style.setProperty('--lift', `${pose.lift}px`)
    stage.style.opacity = String(pose.fade)
    stage.style.visibility = pose.fade < 0.05 ? 'hidden' : 'visible'
  }, [viewer])

  useEffect(() => {
    if (!viewer) return
    viewer.addEventListener('position-updated', follow)
    return () => viewer.removeEventListener('position-updated', follow)
  }, [viewer, follow])

  // New arrows after a step: place them for the camera as it is now, before
  // the first paint, so they never flash at the default angle.
  useLayoutEffect(() => { follow() }, [arrows, follow])

  /*
   * Which arrow is straight ahead, for the label under the ring. Read through
   * `useSyncExternalStore` so that only a change of answer re-renders this, not
   * every frame of the drag that produced it.
   */
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!viewer) return () => {}
      viewer.addEventListener('position-updated', onChange)
      return () => viewer.removeEventListener('position-updated', onChange)
    },
    [viewer],
  )
  const ahead = useSyncExternalStore(
    subscribe,
    () => {
      const camera = cameraOf(viewer)
      if (!camera) return null
      let best: number | null = null
      let bestDelta = AHEAD
      for (const a of arrows) {
        const d = Math.abs(angleDelta(camera.yaw, a.yaw))
        if (d < bestDelta) {
          best = a.id
          bestDelta = d
        }
      }
      return best
    },
    () => null,
  )

  if (arrows.length === 0) return null

  // A hovered id can outlive its arrow across a step, so each is looked up on its own.
  const pick = (id: number | null) => (id === null ? undefined : arrows.find((a) => a.id === id))
  const labelled = pick(busyId) ?? pick(hovered) ?? pick(ahead) ?? null

  return (
    <div
      ref={stageRef}
      className={`pointer-events-none absolute inset-x-0 bottom-0 z-[7] h-[54%] ${className}`}
      style={{ containerType: 'size', perspective: '520px', perspectiveOrigin: '50% 8%' }}
    >
      <div
        ref={ringRef}
        className="absolute left-1/2 top-[58%] rounded-full"
        style={{
          ['--r' as string]: 'clamp(62px, min(17cqw, 34cqh), 128px)',
          width: 'calc(var(--r) * 2)',
          height: 'calc(var(--r) * 2)',
          transform: 'translate(-50%, calc(-50% + var(--lift, 0px))) rotateX(var(--tilt, 64deg))',
          // A faint compass ring, so the chevrons read as standing on something.
          border: '2px solid rgb(255 255 255 / 0.32)',
          boxShadow: '0 0 0 1px rgb(20 17 24 / 0.35), inset 0 0 0 1px rgb(20 17 24 / 0.25)',
        }}
      >
        {arrows.map((a) => {
          const lit = a.id === busyId || a.id === hovered
          return (
            <button
              key={a.id}
              type="button"
              aria-label={`Idź: ${a.label}, ${a.meters} m`}
              disabled={busyId !== null}
              onClick={() => onWalk(a.id)}
              onPointerEnter={() => { setHovered(a.id); onPreload?.(a.id) }}
              onPointerLeave={() => setHovered((h) => (h === a.id ? null : h))}
              onFocus={() => { setHovered(a.id); onPreload?.(a.id) }}
              onBlur={() => setHovered((h) => (h === a.id ? null : h))}
              className="gg-floor-arrow pointer-events-auto absolute left-1/2 top-1/2 cursor-pointer border-0 bg-transparent p-0 outline-none disabled:cursor-progress"
              style={{
                ['--a' as string]: String(a.yaw),
                width: 'calc(var(--r) * 0.66)',
                height: 'calc(var(--r) * 0.66)',
                transform:
                  'translate(-50%, -50%) rotate(calc((var(--a) - var(--cam, 0)) * 1rad)) translateY(calc(var(--r) * -1))',
              }}
            >
              <svg viewBox="0 0 100 100" className="block h-full w-full overflow-visible" aria-hidden>
                {/* Shadow first, nudged towards the viewer, so the chevron looks lifted off the floor. */}
                <path d="M50 14 L90 62 L67 62 L50 41 L33 62 L10 62 Z" transform="translate(0 7)" fill="rgb(0 0 0 / 0.45)" />
                <path
                  d="M50 14 L90 62 L67 62 L50 41 L33 62 L10 62 Z"
                  className="gg-floor-chevron"
                  fill={a.id === busyId ? 'var(--gg-pink)' : lit ? 'var(--gg-lime)' : '#FFFFFF'}
                  stroke="#141118"
                  strokeWidth="6"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          )
        })}
      </div>

      {labelled && (
        <div className="absolute inset-x-0 bottom-2 flex justify-center px-2">
          <span className="max-w-full truncate border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.82)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-white shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
            {busyId !== null ? 'Idę do: ' : ''}
            {labelled.label} · {labelled.meters} m
          </span>
        </div>
      )}
    </div>
  )
}
