'use client'

import type { CSSProperties, ReactNode } from 'react'
import { MAP_SIZE_PX, floorLabel, type Building, type Floor } from '@/lib/constants'
import { floorPlanImageSrc } from '@/lib/floorPlanMeta'
import { fitScale, type PlanView, type PlanWindow } from '@/components/map/planView'

/** What stands around a plan on every screen: buildings, floors, the zoom buttons, the legend and the small plan in the corner. */

/** Zoom, for a head somebody draws on their own (`head` of FloorPlanCanvas). */
export interface PlanZoom {
  /** 1 is the whole plan */
  zoom: number
  atMin: boolean
  atMax: boolean
  closer: () => void
  further: () => void
  all: () => void
}

/** The gym is the second building in the database, but nobody at school calls it that. */
export const BUILDING_TABS: Record<Building, { name: string; note: string }> = {
  'WF-1': { name: 'Szkoła', note: '5 pięter' },
  'WF-2': { name: 'WF', note: '2 piętra' },
}

const GYM_FLOORS = ['Sala WF, parter z szatniami', 'Sala WF, piętro z salą']

export const floorName = (building: Building, floor: Floor) => (building === 'WF-2' ? GYM_FLOORS[floor - 1] : `Piętro ${floor}`)
export const planName = (building: Building, floor: Floor) => (building === 'WF-2' ? `Plan sali WF, ${floor === 1 ? 'parter' : 'piętro'}` : `Plan piętra ${floor}`)

export function BuildingTabs({ buildings, building, pinned, onPick }: { buildings: readonly Building[]; building: Building; /** the building your pin is in */ pinned?: Building | null; onPick: (b: Building) => void }) {
  // One building is a fact, not a choice.
  if (buildings.length < 2) {
    const { name, note } = BUILDING_TABS[building]
    return <div className="bld"><span className="bt on">{name}<small>{note}</small></span></div>
  }
  return (
    <div className="bld" role="group" aria-label="Budynek">
      {buildings.map((b) => (
        <button
          key={b}
          type="button"
          className={`bt ${b === building ? 'on' : ''} ${pinned === b && b !== building ? 'pinned' : ''}`}
          aria-pressed={b === building}
          onClick={() => onPick(b)}
        >{BUILDING_TABS[b].name}<small>{BUILDING_TABS[b].note}</small></button>
      ))}
    </div>
  )
}

export function FloorTabs({
  building,
  floors,
  floor,
  marks = [],
  markLabel = ', tu jest twoja pinezka',
  hit,
  onPick,
}: {
  building: Building
  floors: readonly Floor[]
  /** null while the plan shows another building */
  floor: Floor | null
  /** floors with a pink dot */
  marks?: readonly Floor[]
  markLabel?: string
  /** the floor the photo was taken on, once the round is over */
  hit?: Floor | null
  onPick: (f: Floor) => void
}) {
  return (
    <div className="flrs" role="group" aria-label="Piętro">
      {floors.map((f) => (
        <button
          key={f}
          type="button"
          className={`flr ${f === floor ? 'on' : ''} ${f === hit ? 'hit' : ''} ${marks.includes(f) ? 'pinned' : ''}`}
          aria-pressed={f === floor}
          aria-label={`${floorName(building, f)}${marks.includes(f) ? markLabel : ''}${f === hit ? ', tu zrobiono zdjęcie' : ''}`}
          onClick={() => onPick(f)}
        >{floorLabel(building, f)}</button>
      ))}
    </div>
  )
}

export function ZoomButtons({ zoom }: { zoom: PlanZoom }) {
  return (
    <div className="zctl" data-ui role="group" aria-label="Powiększenie planu">
      <button type="button" className={`flr sm ${zoom.atMin ? 'off' : ''}`} aria-label="Oddal plan" aria-disabled={zoom.atMin} onClick={() => zoom.atMin || zoom.further()}>-</button>
      <button type="button" className={`flr sm ${zoom.atMax ? 'off' : ''}`} aria-label="Przybliż plan" aria-disabled={zoom.atMax} onClick={() => zoom.atMax || zoom.closer()}>+</button>
    </div>
  )
}

/** The strip over a plan. On a phone the floors take a row of their own and the zoom buttons lie on the plan. */
export function PlanHead({ phone, buildings, floors, zoom, onClose }: { phone: boolean; buildings?: ReactNode; floors?: ReactNode; zoom?: ReactNode; onClose?: () => void }) {
  const close = onClose && <button type="button" className="flr sm k" aria-label="Zamknij mapę" onClick={onClose}>X</button>
  return (
    <div className="maphead">
      {buildings}
      {!phone && floors}
      {!phone && zoom}
      {close}
      {phone && floors}
    </div>
  )
}

/** The same colours mean slightly different rooms in the gym, and each of its floors lists only what is on it. */
const SCHOOL = [['klasa', 'Klasa'], ['sala', 'Sala'], ['wc', 'WC'], ['sz', 'Szafki'], ['sch', 'Schody'], ['wy', 'Wyjście'], ['nd', 'Zamknięte']]
const GYM = [
  [['sala', 'Zaplecze'], ['wc', 'WC, natryski'], ['sz', 'Szafki'], ['sch', 'Schody'], ['wy', 'Wyjście'], ['nd', 'Winda'], ['ps', 'Pod salą']],
  [['klasa', 'Sala WF'], ['sala', 'Magazyn'], ['sch', 'Schody'], ['wy', 'Do szkoły'], ['nd', 'Winda']],
]

export function PlanLegend({ building, floor, hint }: { building: Building; floor: Floor; hint?: string | null }) {
  return (
    <div className="legend" role="group" aria-label="Legenda planu">
      {(building === 'WF-2' ? GYM[floor - 1] ?? [] : SCHOOL).map(([id, name]) => <span key={id} className={`lg lg-${id}`}>{name}</span>)}
      {hint && <span className="zhint" aria-hidden>{hint}</span>}
    </div>
  )
}

/** The whole plan as a stamp, with a frame around what the window shows. It leads back to all of it. */
export function PlanMini({ building, floor, view, win, onClick }: { building: Building; floor: Floor; view: PlanView; win: PlanWindow; onClick: () => void }) {
  const [x0, y0, x1, y1] = win.frame
  const [w, h] = [x1 - x0, y1 - y0]
  const k = fitScale(win) * view.zoom
  const [sw, sh] = [win.w / k, win.h / k]
  const part = (from: number, seen: number, all: number) => {
    const a = Math.max(0, Math.min(1, from / all))
    const b = Math.max(0, Math.min(1, (from + seen) / all))
    return [`${(a * 100).toFixed(2)}%`, `${((b - a) * 100).toFixed(2)}%`]
  }
  const [left, width] = part(view.cx - sw / 2 - x0, sw, w)
  const [top, height] = part(view.cy - sh / 2 - y0, sh, h)
  const src = floorPlanImageSrc(building, floor)
  // The picture is the whole sheet; only the frame of it shows.
  const at = (from: number, size: number) => `${size < MAP_SIZE_PX ? ((from / (MAP_SIZE_PX - size)) * 100).toFixed(2) : 0}%`
  const picture: CSSProperties = src ? { backgroundImage: `url(${src})`, backgroundSize: `${((MAP_SIZE_PX / w) * 100).toFixed(2)}% auto`, backgroundPosition: `${at(x0, w)} ${at(y0, h)}` } : {}
  return (
    <button type="button" className="zmini" data-ui aria-label="Pokaż cały plan" onClick={onClick} style={{ ...picture, aspectRatio: `${w} / ${h}` }}>
      <i style={{ left, top, width, height }} />
      <b>×{(Math.round(view.zoom * 10) / 10).toString().replace('.', ',')}</b>
    </button>
  )
}
