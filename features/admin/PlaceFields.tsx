'use client'

import { useId, useRef } from 'react'
import { BUILDING_TABS } from '@/components/redesign/map/PlanParts'
import { AVAILABLE_BUILDINGS, BUILDINGS, floorLabel, type Building, type Floor } from '@/lib/constants'
import { mappedFloors } from '@/lib/mapCoverage'
import LocationPicker from '@/features/moderation/LocationPicker'
import { Check, Segs } from './parts'

export interface PlaceForm {
  name: string
  building: Building
  floor: Floor
  /** null until the pin is down */
  at: { x: number; y: number } | null
  multi: boolean
  also: Floor[]
}

/** What one changes by going to another building: a point on one plan means nothing on the other. */
type Spot = Pick<PlaceForm, 'floor' | 'at' | 'multi' | 'also'>
const NOWHERE: Spot = { floor: 1, at: null, multi: false, also: [] }

/** What both endpoints take: the floor of the pin is always one of the floors it counts on. */
export const placeInput = ({ name, building, floor, at, multi, also }: PlaceForm) => ({
  name: name.trim(),
  building,
  floor,
  ...at,
  validFloors: multi ? [...new Set([floor, ...also])].sort((a, b) => a - b) : [floor],
})

/** The name of a place and where it is. `from` numbers the steps of a new one. */
export function PlaceFields({ form, onChange, from }: { form: PlaceForm; onChange: (change: Partial<PlaceForm>) => void; from?: number }) {
  const id = useId()
  const { name, building, floor, at, multi, also } = form
  const floors = mappedFloors(building).map((f) => ({ id: f, name: floorLabel(building, f) }))
  // A place that stands in a building taken off the map can still be edited there.
  const buildings = BUILDINGS.filter((b) => b === building || AVAILABLE_BUILDINGS.includes(b)).map((b) => ({ id: b, name: BUILDING_TABS[b].name }))
  /** where the pin was in the other building, for who comes back */
  const left = useRef<Partial<Record<Building, Spot>>>({})
  const enter = (next: Building) => {
    if (next === building) return
    left.current[building] = { floor, at, multi, also }
    onChange({ building: next, ...(left.current[next] ?? NOWHERE) })
  }
  const step = (n: number) => (from === undefined ? '' : `${from + n}. `)
  return (
    <>
      <div className="grp">
        <b id={id}>{step(0)}Nazwa lokacji</b>
        <input className="inp wp13-full" type="text" aria-labelledby={id} value={name} maxLength={100} placeholder="np. Sala 205" onChange={(e) => onChange({ name: e.target.value })} />
      </div>
      <div className="grp">
        <b>{step(1)}{buildings.length > 1 ? 'Budynek i piętro' : 'Piętro'}</b>
        <div className="row2">
          {buildings.length > 1 && <Segs name="Budynek" value={building} items={buildings} onPick={enter} />}
          <Segs name="Piętro" value={floor} items={floors} onPick={(f) => onChange({ floor: f, also: also.filter((a) => a !== f) })} />
        </div>
      </div>
      <div className="grp">
        <b>{step(2)}Pinezka celu</b>
        <LocationPicker bare empty={!at} building={building} value={{ x: at?.x ?? 0, y: at?.y ?? 0, floor }} onChange={(x, y) => onChange({ at: { x, y } })} />
        <p className="wp13-gap">{at ? `Pinezka: x ${Math.round(at.x)}, y ${Math.round(at.y)}. Kliknij w inne miejsce, żeby ją przestawić.` : 'Kliknij na planie, żeby ustawić pinezkę celu. Kółko przybliża.'}</p>
        <div className="wp13-gap"><Check name="Obowiązuje na wielu piętrach" on={multi} onFlip={(on) => onChange({ multi: on })} /></div>
        {multi && (
          <>
            <div className="row2 wp13-gap" role="group" aria-label="Też poprawne na piętrach">
              {floors.filter((f) => f.id !== floor).map((f) => {
                const on = also.includes(f.id)
                return <button key={f.id} type="button" className={`b s ${on ? '' : 'g'}`} aria-pressed={on} onClick={() => onChange({ also: on ? also.filter((a) => a !== f.id) : [...also, f.id] })}>{f.name}</button>
              })}
            </div>
            <p className="wp13-gap">Piętra, na których pin jest poprawny (np. klatka schodowa widoczna z dwóch poziomów).</p>
          </>
        )}
      </div>
    </>
  )
}
