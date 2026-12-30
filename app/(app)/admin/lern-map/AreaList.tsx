'use client'

import { useState } from 'react'
import { Check, Pill } from '@/features/admin/parts'
import { areaPlace, placeLook } from '@/features/explore/places'
import { floorLabel, type Building, type Floor } from '@/lib/constants'
import type { MapAreaDTO } from '@/lib/mapAreas'

/** Every marker there is, for finding one without looking for it on the plan. */
export function AreaList({ areas, building, floor, onSelect }: { areas: MapAreaDTO[]; building: Building; floor: Floor; onSelect: (area: MapAreaDTO) => void }) {
  const [onlyHere, setOnlyHere] = useState(true)
  const listed = onlyHere ? areas.filter((a) => a.building === building && a.floor === floor) : areas
  return (
    <>
      <p>Wybierz narzędzie u góry i kliknij plan, albo kliknij znacznik, żeby go edytować.</p>
      <div className="wp13-gap"><Check name={`Tylko ${floorLabel(building, floor)}`} on={onlyHere} onFlip={setOnlyHere} /></div>
      {!listed.length && <p className="empty2">Nic tu jeszcze nie ma.</p>}
      <ul className="wp13-spots">
        {listed.map((a) => (
          <li key={a.id}>
            <button type="button" onClick={() => onSelect(a)}>
              <i className={a.shape} style={{ background: placeLook(areaPlace(a)).tape }} />
              <span>{a.orderIndex}. {a.name}</span>
              {!onlyHere && <small>{floorLabel(a.building as Building, a.floor as Floor)}</small>}
              {!a.isPublished && <Pill>ukryty</Pill>}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
