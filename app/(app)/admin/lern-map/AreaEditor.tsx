'use client'

import { useCallback, useMemo, useState } from 'react'
import { BUILDING_TABS } from '@/components/redesign/map/PlanParts'
import { Failed, Loading, Note, Segs, type NoteText } from '@/features/admin/parts'
import { send } from '@/features/admin/send'
import { useGet } from '@/features/admin/useGet'
import { count, many } from '@/features/admin/words'
import AreaMap, { type AreaGeometry, type MapTool } from '@/features/explore/AreaMap'
import { AVAILABLE_BUILDINGS, floorLabel, type Building, type Floor } from '@/lib/constants'
import { hasFloor, mappedFloors } from '@/lib/mapCoverage'
import type { AreaShape, ExplorePanoramaDTO, MapAreaDTO } from '@/lib/mapAreas'
import { DRAFT_ID, TOOLS, emptyDraft, type Draft } from './areaDraft'
import { AreaForm } from './AreaForm'
import { AreaList } from './AreaList'

const API = '/api/admin/lern-map'

/** The server answers this page with codes. */
const REFUSALS: Record<string, string> = {
  INVALID_INPUT: 'Serwer nie przyjął znacznika. Sprawdź nazwę i liczby.',
  NOT_FOUND: 'Ktoś już usunął ten znacznik. Odśwież stronę.',
}

const inOrder = (a: MapAreaDTO, b: MapAreaDTO) => a.orderIndex - b.orderIndex || a.id - b.id

/**
 * The area editor. Pick a tool, then work on the plan itself:
 *
 *   Wskaż       click a marker to edit it; drag the selected one to move it, drag its corner handles to resize it
 *   Pinezka     click to drop a pin on a spot
 *   Prostokąt   drag out a box over a classroom; a plain click drops a default one to resize
 *   Koło        click to drop a circle, drag its edge handle for the radius
 *
 * Nothing is saved until "Zapisz": the draft lives in this page and is drawn on the map in place of the saved area, so what you see while
 * dragging is what the save will write. The sliders in the form change the same numbers for anybody who would rather type than drag.
 */
export function AreaEditor() {
  const saved = useGet<{ areas: MapAreaDTO[] }>(API)
  // The public answer already has the placed 360s, which is what the form picks from.
  const school = useGet<{ panoramas: ExplorePanoramaDTO[] }>('/api/lern-map')
  const [building, setBuilding] = useState<Building>(AVAILABLE_BUILDINGS[0])
  const [floor, setFloor] = useState<Floor>(1)
  const [tool, setTool] = useState<MapTool>('select')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<NoteText>(null)

  const areas = saved.data?.areas
  const panoramas = school.data?.panoramas ?? []
  /** The saved areas with the draft standing in for the one it changes, or at the end when it is new. */
  const shown = useMemo<MapAreaDTO[]>(() => {
    if (!areas || !draft) return areas ?? []
    return [...areas.filter((a) => a.id !== draft.id), { ...draft, id: draft.id ?? DRAFT_ID }]
  }, [areas, draft])

  const start = (next: Draft) => {
    setDraft(next)
    setNote(null)
    // Back to pointing: the next thing anybody does with a fresh marker is name it or nudge it, not drop another one.
    setTool('select')
  }
  /** A change in the form answers whatever the last save complained about. */
  const change = (next: Draft) => {
    setDraft(next)
    setNote(null)
  }
  const changeGeometry = useCallback((id: number, patch: Partial<AreaGeometry>) => {
    setDraft((d) => (d && (d.id ?? DRAFT_ID) === id ? { ...d, ...patch } : d))
  }, [])
  const select = (a: MapAreaDTO) => {
    // A press on the selected marker that did not move is a click on it. It must not put the saved version over the changes in progress.
    if (draft && (draft.id ?? DRAFT_ID) === a.id) return
    setBuilding(a.building as Building)
    setFloor(a.floor as Floor)
    start({ ...a })
  }

  async function ask(request: Promise<{ ok: true; data: { area?: MapAreaDTO } } | { ok: false; error: string }>, id: number | null, done: string) {
    setBusy(true)
    setNote(null)
    const answer = await request
    setBusy(false)
    if (!answer.ok) {
      setNote({ text: REFUSALS[answer.error] ?? answer.error, bad: true })
      return
    }
    const rest = (areas ?? []).filter((a) => a.id !== id)
    saved.put({ areas: answer.data.area ? [...rest, answer.data.area].sort(inOrder) : rest })
    setDraft(null)
    setNote({ text: done })
  }

  const save = () => {
    if (!draft) return
    if (!draft.name.trim()) {
      setNote({ text: 'Wpisz nazwę.', bad: true })
      return
    }
    const isNew = draft.id === null
    void ask(send(API, isNew ? 'POST' : 'PATCH', { ...draft, id: draft.id ?? undefined }), draft.id, isNew ? `Dodano: ${draft.name.trim()}.` : `Zapisano: ${draft.name.trim()}.`)
  }

  if (saved.error) return <Failed text={saved.error} onRetry={() => saved.reload()} />
  if (!areas) return <Loading />
  const seen = areas.filter((a) => a.isPublished).length

  return (
    <>
      <div className="bar2">
        {AVAILABLE_BUILDINGS.length > 1 && <Segs name="Budynek" value={building} items={AVAILABLE_BUILDINGS.map((b) => ({ id: b, name: BUILDING_TABS[b].name }))} onPick={(b) => { setBuilding(b); if (!hasFloor(b, floor)) setFloor(1) }} />}
        <Segs name="Piętro" value={floor} items={mappedFloors(building).map((f) => ({ id: f, name: floorLabel(building, f) }))} onPick={setFloor} />
        <Segs name="Narzędzie" value={tool} items={TOOLS} onPick={setTool} />
        <small className="wp13-quiet">{many(areas.length, 'znacznik', 'znaczniki', 'znaczników')}, {count(seen)} widać w grze</small>
      </div>
      <div className="wp13-map">
        <AreaMap
          building={building}
          floor={floor}
          areas={shown}
          panoramas={panoramas}
          selectedId={draft ? (draft.id ?? DRAFT_ID) : null}
          selectedPanoramaId={draft?.panoramaId ?? null}
          tool={tool}
          hint={TOOLS.find((t) => t.id === tool)?.hint}
          onSelect={select}
          // A 360 pressed while a room is on the form is linked to it: "this room is the one you see from that photo".
          onSelectPanorama={(p) => setDraft((d) => (d ? { ...d, panoramaId: p.id } : d))}
          onPlace={(x, y, shape: AreaShape) => start(emptyDraft(building, floor, x, y, shape))}
          onDrawRect={(x, y, width, height) => start({ ...emptyDraft(building, floor, x, y, 'rect'), width, height })}
          onChangeGeometry={changeGeometry}
          className="wp13-board"
        />
        <aside className="panel wp13-tool" aria-label="Znaczniki">
          <Note note={note} />
          {draft
            ? <AreaForm key={draft.id ?? 'new'} draft={draft} panoramas={panoramas} busy={busy} onChange={change} onSave={save} onCancel={() => setDraft(null)} onRemove={(id) => void ask(send(API, 'DELETE', { id }), id, `Usunięto: ${draft.name}.`)} />
            : <AreaList areas={areas} building={building} floor={floor} onSelect={select} />}
        </aside>
      </div>
    </>
  )
}
