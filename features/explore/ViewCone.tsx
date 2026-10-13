'use client'

import { useId, useSyncExternalStore } from 'react'
import { bearingForYaw } from '@/lib/mapAreas'
import { noCamera, type CameraStore } from '@/features/explore/cameraStore'

/**
 * "You are here", and the slice of the plan you are looking at.
 *
 * The marker is drawn wherever the open 360 stands. The cone only appears for
 * a calibrated panorama: without `northYaw` there is no way to know which way
 * on the plan the camera faces, and a cone pointing the wrong way is worse
 * than none. It turns live with the sphere through the camera store, so a drag
 * inside the 360 re-renders this one SVG and nothing else on the page.
 */

interface ViewConeProps {
  store: CameraStore
  panoramaId: number
  northYaw: number | null
  /** Screen position of the panorama, in the parent's pixels. */
  left: number
  top: number
  /** Radius of the cone in screen pixels. */
  reach?: number
  className?: string
}

/** The cone as an SVG path, apex at the origin, `bearing` clockwise from up. */
function wedge(bearing: number, fov: number, r: number): string {
  const a = bearing - fov / 2
  const b = bearing + fov / 2
  const p = (t: number) => `${(Math.sin(t) * r).toFixed(2)} ${(-Math.cos(t) * r).toFixed(2)}`
  return `M0 0 L${p(a)} A${r} ${r} 0 ${fov > Math.PI ? 1 : 0} 1 ${p(b)} Z`
}

export default function ViewCone({ store, panoramaId, northYaw, left, top, reach = 64, className = '' }: ViewConeProps) {
  const camera = useSyncExternalStore(store.subscribe, store.get, noCamera)
  const gradient = `gg-cone-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const live = camera !== null && camera.panoramaId === panoramaId && northYaw !== null
  const bearing = live ? bearingForYaw(northYaw, camera.yaw) : 0
  const fov = live ? Math.min(Math.max(camera.hFov, 0.35), 2.6) : 0
  const box = reach * 2 + 8

  return (
    <svg
      aria-hidden
      width={box}
      height={box}
      viewBox={`${-box / 2} ${-box / 2} ${box} ${box}`}
      className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 overflow-visible ${className}`}
      style={{ left, top }}
    >
      <defs>
        <radialGradient id={gradient} cx="0" cy="0" r={reach} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FF3D9A" stopOpacity="0.62" />
          <stop offset="1" stopColor="#FF3D9A" stopOpacity="0.06" />
        </radialGradient>
      </defs>
      {live && (
        <path
          d={wedge(bearing, fov, reach)}
          fill={`url(#${gradient})`}
          stroke="#FF3D9A"
          strokeOpacity="0.55"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
      {/* The pulse is CSS, so reduced motion stills it without this file knowing. */}
      <circle r="13" fill="#FF3D9A" className="gg-here-pulse" />
      <circle r="9" fill="#FF3D9A" stroke="#FFFFFF" strokeWidth="3" />
      <circle r="10.5" fill="none" stroke="#141118" strokeWidth="1.5" />
    </svg>
  )
}
