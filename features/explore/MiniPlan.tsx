'use client'

import type { CSSProperties } from 'react'
import { planFrame } from '@/components/map/planView'
import { MAP_SIZE_PX, floorLabel, type Building, type Floor } from '@/lib/constants'
import { floorPlanImageSrc } from '@/lib/floorPlanMeta'
import type { ExplorePanoramaDTO } from '@/lib/mapAreas'
import type { CameraStore } from './cameraStore'
import { Me } from './Me'
import { routeDots } from './planMarks'
import type { RouteNow } from './useSchoolWalk'

/** The plan of this floor in the corner of the 360, with you and your route on it. It leads back to the real one. */
export function MiniPlan({ at, camera, route, note, onOpen }: { at: ExplorePanoramaDTO; camera: CameraStore; route: RouteNow | null; note?: string | null; onOpen: () => void }) {
  const [building, floor] = [at.building as Building, at.floor as Floor]
  const [x0, y0, x1, y1] = planFrame(building)
  const [w, h] = [x1 - x0, y1 - y0]
  const src = floorPlanImageSrc(building, floor)
  // the picture is the whole sheet; only the frame of it shows
  const shift = (from: number, size: number) => `${((from / (MAP_SIZE_PX - size)) * 100).toFixed(2)}%`
  const sheet: CSSProperties = src ? { backgroundImage: `url(${src})`, backgroundSize: `${((MAP_SIZE_PX / w) * 100).toFixed(2)}% auto`, backgroundPosition: `${shift(x0, w)} ${shift(y0, h)}` } : {}
  const place = (p: { x: number; y: number }) => ({ left: `${(((p.x - x0) / w) * 100).toFixed(2)}%`, top: `${(((p.y - y0) / h) * 100).toFixed(2)}%` })
  const label = floorLabel(building, floor)
  return (
    <button type="button" className="xmini wp10-mini" onClick={onOpen} aria-label={`Otwórz plan piętra ${label}`}>
      <span className="wp10-sheet" style={{ ...sheet, aspectRatio: `${w} / ${h}` }}>
        {route && routeDots(route.legs, building, floor).map((d, k) => <i key={k} className={`xdot ${d.done ? 'done' : ''}`} style={place(d)} />)}
        <Me camera={camera} at={at} style={place(at)} />
      </span>
      <b>Plan · {label}{note && <small>{note}</small>}</b>
    </button>
  )
}
