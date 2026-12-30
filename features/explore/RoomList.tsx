'use client'

import type { KeyboardEvent, ReactNode } from 'react'
import { floorLabel, type Building, type Floor } from '@/lib/constants'
import { plural } from '@/lib/mapCoverage'
import { placeLook, standsIn, type Place } from './places'
import type { SchoolWalk } from './useSchoolWalk'
import { metres } from './walkGraph'

/** Up and down go from row to row, and from the first one back to the field. */
export function roam(e: KeyboardEvent<HTMLElement>) {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
  const all = [...document.querySelectorAll<HTMLElement>('[data-room-row]')]
  const k = all.indexOf(document.activeElement as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1)
  const to = k < 0 ? document.querySelector<HTMLElement>('[data-room-field]') : all[k]
  if (!to) return
  e.preventDefault()
  to.focus()
}

function Row({ mark, name, note, on, onClick }: { mark: string; name: string; note: string; on?: boolean; onClick: () => void }) {
  return (
    <li>
      <button type="button" data-room-row className={`xrow ${on ? 'on' : ''}`} aria-pressed={on} onClick={onClick}>
        <i aria-hidden className={`xk ${mark}`} />
        <span className="gg-grow"><b>{name}</b><small>{note}</small></span>
        <em aria-hidden>›</em>
      </button>
    </li>
  )
}

/** What was found, or everything on this floor, with how far each is from where you stand. */
export function RoomList({
  walk,
  places,
  picked,
  searching,
  stops,
  onPick,
  onTour,
  children,
}: {
  walk: SchoolWalk
  places: readonly Place[]
  picked: Place | null
  searching: boolean
  /** how many rooms the tour goes round; no tour with 0 */
  stops: number
  onPick: (p: Place) => void
  onTour: () => void
  /** at the end of an empty list */
  children?: ReactNode
}) {
  const { data, failed, wayTo } = walk
  const where = (p: Place) => {
    const way = wayTo?.(p.targets)
    const { building, floor } = way?.target ?? p.targets[0]
    const level = floorLabel(building as Building, floor as Floor)
    if (!way) return level
    if (way.path.length === 1) return `${level} · ${standsIn(p, walk.here) ? 'tu stoisz' : 'tuż obok'}`
    return `${level} · ${metres(way.distance)} m stąd`
  }

  let note = ''
  if (searching) note = places.length ? `${places.length} ${plural(places.length, 'miejsce', 'miejsca', 'miejsc')}` : ''
  else if (!data && !failed) note = 'Wczytuję widoki 360'
  else if (wayTo && places.length) note = 'od miejsca, gdzie stoisz'

  return (
    <>
      <div className="pzsbh wp10-listh"><span className="stks"><h2 className="tp">{searching ? 'Wyniki' : 'Na tym piętrze'}</h2></span>{note && <small role="status">{note}</small>}</div>
      <ul className="xlist" onKeyDown={roam}>
        {!searching && stops > 0 && <Row mark="k-wycieczka" name="Wycieczka po szkole" note={`${stops} ${plural(stops, 'przystanek', 'przystanki', 'przystanków')}, po kolei`} onClick={onTour} />}
        {places.map((p) => <Row key={p.key} mark={placeLook(p).mark} name={p.name} note={where(p)} on={p.key === picked?.key} onClick={() => onPick(p)} />)}
      </ul>
      {searching && !places.length && (data || failed) && <p className="pzsbe">Nic takiego nie ma. Spróbuj numeru sali albo słowa „toaleta”.</p>}
      {!searching && data && !walk.areas.length && <p className="pzsbe">Wkrótce opiszemy tu każdą salę</p>}
      {children}
    </>
  )
}
