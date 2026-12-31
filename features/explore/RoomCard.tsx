'use client'

import { useEffect, useRef, type CSSProperties } from 'react'
import { Btn } from '@/components/redesign/ui'
import { floorLabel, type Building, type Floor } from '@/lib/constants'
import { placeLook, standsIn, type Place } from './places'
import { metres } from './walkGraph'
import type { SchoolWalk } from './useSchoolWalk'

/** People walk about this many metres a minute in a school corridor. */
const PER_MINUTE = 70

export interface Tour {
  /** the stop on the screen, from 0 */
  at: number
  stops: number
  go: (at: number) => void
}

/**
 * The card of a room: what it is, how far, and the two ways to see it. During the tour also the way to the next stop. The plan and the list
 * stay in use next to it, so it takes the focus when it opens but does not keep it; Escape is the screen's.
 */
export function RoomCard({ place, walk, tour, onLead, onLook, onClose }: { place: Place; walk: SchoolWalk; tour: Tour | null; onLead: () => void; onLook: () => void; onClose: () => void }) {
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const before = document.activeElement
    card.current?.focus({ preventScroll: true })
    return () => {
      // back to where it was opened from, unless somebody has gone on already
      if (document.activeElement === document.body && before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true })
    }
  }, [])

  const look = placeLook(place)
  const way = walk.wayTo?.(place.targets) ?? null
  const target = way?.target ?? place.targets[0]
  const there = way?.path.length === 1
  const far = way && metres(way.distance)
  const facts = [
    [floorLabel(target.building as Building, target.floor as Floor), 'piętro'],
    ...(way && !there ? [[`${far} m`, 'stąd'], [`${Math.max(1, Math.round((far ?? 0) / PER_MINUTE))} min`, 'spacerem']] : []),
  ]
  const canSee = walk.canSee(target)
  return (
    <div className="xsheet wp10-card">
      <div ref={card} className="xsheetc" role="dialog" aria-label={place.name} tabIndex={-1}>
        <button type="button" className="xbtn wp10-cardx" aria-label="Zamknij opis sali" onClick={onClose}>X</button>
        <span className="rtape" style={{ '--rc': look.tape, alignSelf: 'flex-start', margin: 0 } as CSSProperties}>{look.kind}</span>
        <h2>{place.name}</h2>
        {place.description && <p className="wp10-about">{place.description}</p>}
        <div className="pzfacts wp10-facts">{facts.map(([v, k]) => <div key={k}><b>{v}</b><small>{k}</small></div>)}</div>
        {there && <p>{standsIn(place, walk.here) ? 'Tu właśnie stoisz.' : 'To tuż obok ciebie.'}</p>}
        {!way && walk.data && <p>{walk.here ? 'Nie znam jeszcze drogi z miejsca, w którym stoisz.' : 'Na planie nie ma jeszcze widoków 360, więc nie poprowadzę.'}</p>}
        <div className="cta">
          {way && !there && <Btn onClick={onLead}>Prowadź</Btn>}
          {canSee && <Btn tone={way && !there ? 'c' : undefined} onClick={onLook}>Zobacz w 360</Btn>}
        </div>
        {tour && (
          <div className="wp10-tour">
            <button type="button" className="lnk" disabled={tour.at === 0} onClick={() => tour.go(tour.at - 1)}>Wstecz</button>
            <small role="status">Przystanek {tour.at + 1} z {tour.stops}<span className="sr-only">: {place.name}</span></small>
            {tour.at < tour.stops - 1 ? <button type="button" className="lnk" onClick={() => tour.go(tour.at + 1)}>Dalej</button> : <button type="button" className="lnk" onClick={onClose}>Koniec</button>}
          </div>
        )}
      </div>
    </div>
  )
}
