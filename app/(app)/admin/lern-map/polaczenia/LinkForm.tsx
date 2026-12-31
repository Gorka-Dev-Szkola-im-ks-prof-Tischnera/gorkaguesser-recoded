'use client'

import type { ReactNode } from 'react'
import { Field } from '@/features/admin/parts'
import { FORCE_REASON_MAX, LINK_KINDS, LINK_KIND_LABELS, LINK_LABEL_MAX, type LinkKind } from '@/lib/panoramaLinkTypes'

export type Direction = 'both' | 'forward' | 'backward'

export interface LinkValues {
  kind: LinkKind
  /** under the arrow in the first panorama, and in the second one */
  label: string
  labelBack: string
  direction: Direction
  forceReason: string
}

const DIRECTIONS: Record<Direction, (from: string, to: string) => string> = {
  both: () => 'W obie strony',
  forward: (from, to) => `Tylko z ${from} do ${to}`,
  backward: (from, to) => `Tylko z ${to} do ${from}`,
}

/** What a link is called, where it leads and which way. For a new one and for one that is stored. */
export function LinkForm({ title, meta, from, to, value, directions, crossesWall, problem, onChange, onKind, onSave, children }: {
  title: string
  meta: string
  from: string
  to: string
  value: LinkValues
  directions: readonly Direction[]
  /** the line goes through a wall on the plan, so it needs a reason */
  crossesWall: boolean
  problem?: string | null
  onChange: (change: Partial<LinkValues>) => void
  onKind: (kind: LinkKind) => void
  onSave: () => void
  /** the buttons */
  children: ReactNode
}) {
  return (
    <form
      className="wp13-stack"
      onSubmit={(e) => {
        e.preventDefault()
        onSave()
      }}
    >
      <div><h3>{title}</h3><p>{meta}</p></div>
      {problem && <p role="alert" className="msg2 wp13-bad">{problem}</p>}
      <Field wide name="Rodzaj">
        <select className="inp" value={value.kind} onChange={(e) => onKind(e.target.value as LinkKind)}>
          {LINK_KINDS.map((k) => <option key={k} value={k}>{LINK_KIND_LABELS[k]}</option>)}
        </select>
      </Field>
      {/* One field for each arrow that will be there. */}
      {value.direction !== 'backward' && (
        <Field wide name={`Napis pod strzałką w ${from}`} note={`Puste znaczy: ${to}`}>
          <input className="inp" maxLength={LINK_LABEL_MAX} value={value.label} placeholder="np. Sala 12, Korytarz" onChange={(e) => onChange({ label: e.target.value })} />
        </Field>
      )}
      {value.direction !== 'forward' && (
        <Field wide name={`Napis pod strzałką w ${to}`} note={`Puste znaczy: ${from}`}>
          <input className="inp" maxLength={LINK_LABEL_MAX} value={value.labelBack} onChange={(e) => onChange({ labelBack: e.target.value })} />
        </Field>
      )}
      <fieldset className="wp13-ways">
        <legend>Kierunek</legend>
        {directions.map((d) => (
          <label key={d}><input type="radio" name="kierunek" checked={value.direction === d} onChange={() => onChange({ direction: d })} />{DIRECTIONS[d](from, to)}</label>
        ))}
      </fieldset>
      {crossesWall && (
        <Field wide name="Ta linia przechodzi przez ścianę na planie" note="Zostaw ją tylko z powodem, np. szklane drzwi, których nie ma na planie.">
          <textarea className="inp" maxLength={FORCE_REASON_MAX} value={value.forceReason} placeholder="Powód" onChange={(e) => onChange({ forceReason: e.target.value })} />
        </Field>
      )}
      {children}
    </form>
  )
}
