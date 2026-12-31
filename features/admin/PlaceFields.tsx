'use client'

import { useId } from 'react'
import { FLOORS, floorLabel, type Floor } from '@/lib/constants'
import LocationPicker from '@/features/moderation/LocationPicker'
import { Check, Segs } from './parts'

export interface PlaceForm {
  name: string
  floor: Floor
  /** null until the pin is down */
  at: { x: number; y: number } | null
  multi: boolean
  also: Floor[]
}

const ITEMS = FLOORS.map((id) => ({ id, name: floorLabel('WF-1', id) }))

/** What both endpoints take: the floor of the pin is always one of the floors it counts on. */
export const placeInput = ({ name, floor, at, multi, also }: PlaceForm) => ({
  name: name.trim(),
  floor,
  ...at,
  validFloors: multi ? [...new Set([floor, ...also])].sort((a, b) => a - b) : [floor],
})

/** The name of a place and where it is. `from` numbers the steps of a new one. */
export function PlaceFields({ form, onChange, from }: { form: PlaceForm; onChange: (change: Partial<PlaceForm>) => void; from?: number }) {
  const id = useId()
  const { name, floor, at, multi, also } = form
  const step = (n: number) => (from === undefined ? '' : `${from + n}. `)
  return (
    <>
      <div className="grp">
        <b id={id}>{step(0)}Nazwa lokacji</b>
        <input className="inp wp13-full" type="text" aria-labelledby={id} value={name} maxLength={100} placeholder="np. Sala 205" onChange={(e) => onChange({ name: e.target.value })} />
      </div>
      <div className="grp"><b>{step(1)}Piętro</b><Segs name="Piętro" value={floor} items={ITEMS} onPick={(f) => onChange({ floor: f, also: also.filter((a) => a !== f) })} /></div>
      <div className="grp">
        <b>{step(2)}Pinezka celu</b>
        <LocationPicker bare empty={!at} value={{ x: at?.x ?? 0, y: at?.y ?? 0, floor }} onChange={(x, y) => onChange({ at: { x, y } })} />
        <p className="wp13-gap">{at ? `Pinezka: x ${Math.round(at.x)}, y ${Math.round(at.y)}. Kliknij w inne miejsce, żeby ją przestawić.` : 'Kliknij na planie, żeby ustawić pinezkę celu. Kółko przybliża.'}</p>
        <div className="wp13-gap"><Check name="Obowiązuje na wielu piętrach" on={multi} onFlip={(on) => onChange({ multi: on })} /></div>
        {multi && (
          <>
            <div className="row2 wp13-gap" role="group" aria-label="Też poprawne na piętrach">
              {ITEMS.filter((f) => f.id !== floor).map((f) => {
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
