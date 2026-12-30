'use client'

import { useState } from 'react'
import { Ask, Check, Field, Segs } from '@/features/admin/parts'
import { floorLabel, type Building, type Floor } from '@/lib/constants'
import { ROOM_TYPES, ROOM_TYPE_META, type ExplorePanoramaDTO, type RoomType } from '@/lib/mapAreas'
import { SHAPES, type Draft } from './areaDraft'

/** The marker that is being drawn or changed. Dragging it on the plan changes the same draft. */
export function AreaForm({ draft, panoramas, busy, onChange, onSave, onCancel, onRemove }: { draft: Draft; panoramas: ExplorePanoramaDTO[]; busy: boolean; onChange: (draft: Draft) => void; onSave: () => void; onCancel: () => void; onRemove: (id: number) => void }) {
  const [asking, setAsking] = useState(false)
  const { id } = draft
  const set = (change: Partial<Draft>) => onChange({ ...draft, ...change })
  return (
    <form
      className="wp13-stack"
      onSubmit={(e) => {
        e.preventDefault()
        onSave()
      }}
    >
      <div>
        <h3>{id === null ? 'Nowy znacznik' : 'Zmień znacznik'}</h3>
        <p>{floorLabel(draft.building as Building, draft.floor as Floor)}, x {Math.round(draft.x)}, y {Math.round(draft.y)}</p>
      </div>
      {/* Drawn, named, saved: a new marker asks for its name right away. */}
      <Field wide name="Nazwa"><input className="inp" autoFocus={id === null} maxLength={80} placeholder="np. Sala 12" value={draft.name} onChange={(e) => set({ name: e.target.value })} /></Field>
      <Field wide name="Co tu jest?"><textarea className="inp" maxLength={600} placeholder="np. Matematyka i informatyka. Tu są lekcje programowania." value={draft.description} onChange={(e) => set({ description: e.target.value })} /></Field>
      <Field wide name="Rodzaj">
        <select className="inp" value={draft.roomType} onChange={(e) => set({ roomType: e.target.value as RoomType })}>
          {ROOM_TYPES.map((t) => <option key={t} value={t}>{ROOM_TYPE_META[t].label}</option>)}
        </select>
      </Field>
      <Segs name="Kształt" value={draft.shape} items={SHAPES} onPick={(shape) => set({ shape })} />
      {draft.shape === 'circle' && <Range name="Promień" min={15} max={400} value={draft.radius} onSlide={(radius) => set({ radius })} />}
      {draft.shape === 'rect' && (
        <div>
          <Range name="Szerokość" min={20} max={1200} value={draft.width} onSlide={(width) => set({ width })} />
          <Range name="Wysokość" min={20} max={1200} value={draft.height} onSlide={(height) => set({ height })} />
        </div>
      )}
      {draft.shape === 'pin' && <p>Pinezka wskazuje jeden punkt, jak cel na mapie po puzzlach. Przeciągnij ją na planie, żeby poprawić miejsce.</p>}
      <Field wide name="Widok 360" note="Możesz też kliknąć kropkę na planie.">
        <select className="inp" value={draft.panoramaId ?? ''} onChange={(e) => set({ panoramaId: Number(e.target.value) || null })}>
          <option value="">brak</option>
          {panoramas.filter((p) => p.building === draft.building && p.floor === draft.floor).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Field>
      <Field name="Kolejność" note={id === null ? '0 stawia na końcu' : undefined}>
        <input className="inp wp13-short" type="number" inputMode="numeric" min={0} max={999} step={1} value={draft.orderIndex} onChange={(e) => set({ orderIndex: Math.min(999, Math.max(0, Math.trunc(Number(e.target.value)) || 0)) })} />
      </Field>
      <Check name="Widoczny na mapie dla wszystkich" on={draft.isPublished} onFlip={(isPublished) => set({ isPublished })} />
      <div className="grp">
        <div className="row2">
          <button type="submit" className="b" disabled={busy}>{busy ? 'Zapisuję…' : 'Zapisz'}</button>
          <button type="button" className="b g" onClick={onCancel}>Anuluj</button>
          {id !== null && <button type="button" className="b g wp13-end" aria-expanded={asking} onClick={() => setAsking(!asking)}>Usuń</button>}
        </div>
        {asking && id !== null && <Ask text={`Usunąć znacznik „${draft.name}”? Tego nie da się cofnąć.`} yes="Usuń znacznik" busy={busy} onYes={() => onRemove(id)} onNo={() => setAsking(false)} />}
      </div>
    </form>
  )
}

/** A slider with its number. */
function Range({ name, min, max, value, onSlide }: { name: string; min: number; max: number; value: number; onSlide: (value: number) => void }) {
  return (
    <label className="wp13-range">
      <span>{name}</span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onSlide(Number(e.target.value))} />
      <output>{Math.round(value)}</output>
    </label>
  )
}
