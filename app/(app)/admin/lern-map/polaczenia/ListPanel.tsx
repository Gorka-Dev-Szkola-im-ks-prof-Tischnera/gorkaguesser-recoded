'use client'

import { useState } from 'react'
import { Check, Segs } from '@/features/admin/parts'
import { many } from '@/features/admin/words'
import { FLOORS, type Floor } from '@/lib/constants'
import { isStairs, reverseKind, type LinkCoverage, type LinkPanoramaDTO, type PanoramaLinkDTO } from '@/lib/panoramaLinkTypes'
import { KindIcon } from './KindIcon'
import type { Names } from './SuggestPanel'

/** Lista: every panorama of a floor with its links, and how many have none yet. All of the plan without a mouse. */
export function ListPanel({ floor, onFloor, nodes, links, coverage, unplaced, names, onShow, onArrows, onLink }: {
  floor: Floor
  onFloor: (floor: Floor) => void
  nodes: LinkPanoramaDTO[]
  links: PanoramaLinkDTO[]
  coverage: LinkCoverage
  unplaced: LinkPanoramaDTO[]
  names: Names
  onShow: (id: number) => void
  onArrows: (id: number) => void
  onLink: (id: number) => void
}) {
  const [onlyAlone, setOnlyAlone] = useState(false)
  const alone = (f: number) => coverage.unlinkedByFloor[f] ?? 0
  const own = (p: LinkPanoramaDTO) => links.filter((l) => l.fromId === p.id || l.toId === p.id)
  const title = names.floorName(floor)
  return (
    <div className="wp13-stack">
      <Segs name="Piętro, w nawiasie panoramy bez połączeń" value={floor} items={FLOORS.map((f) => ({ id: f, name: `${names.floorName(f)}${alone(f) ? ` (${alone(f)})` : ''}` }))} onPick={onFloor} />
      <Check name={`Tylko bez połączeń (${alone(floor)} na ${title})`} on={onlyAlone} onFlip={setOnlyAlone} />
      {!nodes.length && <p>Brak panoram na {title}.</p>}
      <ul className="wp13-stops">
        {nodes.map((p) => ({ p, own: own(p) })).filter((x) => !onlyAlone || !x.own.length).map(({ p, own: its }) => (
          <li key={p.id}>
            <div className="wp13-stop">
              <span>
                <b>{p.name}</b>
                <small>{[many(its.length, 'połączenie', 'połączenia', 'połączeń'), !(p.isActive && p.showInExplore) && 'ukryta', p.northYaw === null && 'bez kierunku', p.inWall && 'w ścianie'].filter(Boolean).join(', ')}</small>
              </span>
              <button type="button" className="b g s" aria-label={`Pokaż na planie: ${p.name}`} onClick={() => onShow(p.id)}>Na planie</button>
              <button type="button" className="b g s" aria-label={`Strzałki w: ${p.name}`} onClick={() => onArrows(p.id)}>Strzałki</button>
            </div>
            {its.map((l) => {
              const out = l.fromId === p.id
              const other = out ? l.toId : l.fromId
              const label = out ? l.label : l.bidirectional ? l.labelBack : `tylko z ${names.name(l.fromId)}`
              const more = [
                names.name(other),
                names.floorOf(other) !== p.floor && names.floorName(names.floorOf(other)),
                !l.bidirectional && (out ? 'w jedną stronę' : 'tylko tutaj'),
                l.crossesWall && 'przez ścianę',
              ].filter(Boolean).join(', ')
              return (
                <button key={l.id} type="button" className="wp13-way-row" onClick={() => onLink(l.id)}>
                  <KindIcon kind={isStairs(l.kind) && !out ? reverseKind(l.kind) : l.kind} />
                  <span>{label || names.name(other)}<small>{more}</small></span>
                </button>
              )
            })}
          </li>
        ))}
      </ul>
      {unplaced.length > 0 && (
        <details className="grp">
          <summary>Bez miejsca na planie: {unplaced.length}</summary>
          <p>Ich współrzędne to jeszcze 0,0 albo 0,5. Ustaw pinezkę w Lokalizacjach, wtedy pojawią się na planie.</p>
          <p>{unplaced.map((p) => p.name).join(', ')}</p>
        </details>
      )}
    </div>
  )
}
