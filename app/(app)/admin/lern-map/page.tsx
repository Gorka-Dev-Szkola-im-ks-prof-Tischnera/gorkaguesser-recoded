'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { GGMeta } from '@/components/gg'
import AreaMap, { type AreaGeometry, type MapTool } from '@/features/explore/AreaMap'
import {
  ROOM_TYPES,
  ROOM_TYPE_META,
  type AreaShape,
  type ExplorePanoramaDTO,
  type MapAreaDTO,
  type RoomType,
} from '@/lib/mapAreas'
import { AVAILABLE_BUILDINGS, FLOORS, floorLabel, type Building, type Floor } from '@/lib/constants'

/**
 * The area editor.
 *
 * ── Why its own route, not a ninth admin tab ────────────────────────────────
 * `app/(app)/admin/page.tsx` is a 2,323-line client component with eight tabs
 * and module-private style constants. Adding a ninth tab there means a diff
 * nobody can review, in the file every other admin function lives in. A sibling
 * route under the same `/admin` prefix inherits the same `ADMIN_PATHS` guard in
 * proxy.ts and costs that file nothing.
 *
 * ── How marking works ───────────────────────────────────────────────────────
 * Pick a tool, then work on the plan itself:
 *
 *   Wskaż       click a marker to edit it; drag the selected one to move it,
 *               drag its corner handles to resize it
 *   Pinezka     click to drop the puzzle reveal's answer pin on a spot
 *   Prostokąt   drag out a box over a classroom; a plain click drops a default
 *               one to resize
 *   Koło        click to drop a circle, drag its edge handle for the radius
 *
 * Nothing is saved until "Zapisz": the draft lives in this page and is drawn on
 * the map in place of the saved area, so what you see while dragging is what
 * the save will write. The sliders in the panel edit the same numbers for
 * anybody who would rather type than drag.
 */

const CARD =
  'rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3.5 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]'
const FIELD =
  'w-full border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] text-[var(--gg-ink)] px-2.5 py-1.5 font-ui text-[13px] text-[var(--gg-ink)] outline-none focus:border-[var(--gg-pink)]'
/* No colour here: every caller pairs it with a background, and the ink has to
   follow that background rather than being hardcoded dark. min-h-11: the
   floor and tool buttons were 32 px tall, under the 44 px touch target. */
const BTN =
  'inline-flex min-h-11 cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] disabled:cursor-not-allowed disabled:opacity-50'
const LABEL = 'w-[86px] flex-none font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]'

/** A saved area, or a new one that has no id yet. */
type Draft = Omit<MapAreaDTO, 'id'> & { id: number | null }

/** The id the map sees for an unsaved draft. Never a real one: those are positive. */
const DRAFT_ID = -1

const TOOLS: { id: MapTool; label: string; hint: string }[] = [
  { id: 'select', label: '↖ Wskaż', hint: 'Kliknij znacznik, aby edytować · przeciągnij zaznaczony, aby przesunąć' },
  { id: 'pin', label: '📍 Pinezka', hint: 'Kliknij miejsce, aby postawić pinezkę' },
  { id: 'rect', label: '▭ Prostokąt', hint: 'Przeciągnij, aby narysować salę · kliknij, aby wstawić domyślny' },
  { id: 'circle', label: '◯ Koło', hint: 'Kliknij środek, aby postawić koło · uchwyt zmienia promień' },
]

const SHAPE_LABEL: Record<AreaShape, string> = { rect: '▭ Prostokąt', circle: '◯ Koło', pin: '📍 Pinezka' }

function emptyDraft(building: Building, floor: Floor, x: number, y: number, shape: AreaShape): Draft {
  return {
    id: null,
    building,
    floor,
    x,
    y,
    radius: 60,
    shape,
    width: 160,
    height: 120,
    panoramaId: null,
    name: '',
    description: '',
    // A pin marks a spot; a box or a circle is nearly always a room.
    roomType: shape === 'pin' ? 'other' : 'classroom',
    orderIndex: 0,
    // Visible the moment it is saved. The editor exists so the map gets drawn;
    // a marker that then has to be found and switched on separately is one the
    // author forgets, and the checkbox below is still there to hide a draft.
    isPublished: true,
  }
}

export default function AdminLernMapPage() {
  const [areas, setAreas] = useState<MapAreaDTO[] | null>(null)
  const [panoramas, setPanoramas] = useState<ExplorePanoramaDTO[]>([])
  const [building, setBuilding] = useState<Building>(AVAILABLE_BUILDINGS[0])
  const [floor, setFloor] = useState<Floor>(1)
  const [tool, setTool] = useState<MapTool>('select')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [onlyThisFloor, setOnlyThisFloor] = useState(true)

  const load = useCallback(async () => {
    // The public route already returns the placed 360s, which is exactly what
    // the "stoi przy panoramie" picker needs; no second admin endpoint.
    const [adminRes, publicRes] = await Promise.all([
      fetch('/api/admin/lern-map'),
      fetch('/api/lern-map'),
    ])
    if (!adminRes.ok) { setAreas([]); return }
    const data = await adminRes.json()
    setAreas(data.areas ?? [])
    if (publicRes.ok) {
      const pub = await publicRes.json()
      setPanoramas(pub.panoramas ?? [])
    }
  }, [])

  // The first load starts from a timer callback rather than the effect body,
  // so no setState runs synchronously inside the effect.
  useEffect(() => {
    const t = setTimeout(() => { void load() }, 0)
    return () => clearTimeout(t)
  }, [load])

  /**
   * What the map draws: the saved areas with the draft standing in for the one
   * it edits, or added to the end when it is new. Dragging on the map edits the
   * draft, so the marker moves live and nothing is written until "Zapisz".
   */
  const shown = useMemo<MapAreaDTO[]>(() => {
    if (!areas) return []
    if (!draft) return areas
    const rest = draft.id === null ? areas : areas.filter((a) => a.id !== draft.id)
    return [...rest, { ...draft, id: draft.id ?? DRAFT_ID }]
  }, [areas, draft])

  const selectedId = draft ? (draft.id ?? DRAFT_ID) : null

  const startDraft = useCallback((x: number, y: number, shape: AreaShape) => {
    setDraft(emptyDraft(building, floor, x, y, shape))
    // Back to pointing after a placement: the next thing anybody does with a
    // fresh marker is name it or nudge it, not drop another one.
    setTool('select')
  }, [building, floor])

  const drawRect = useCallback((x: number, y: number, width: number, height: number) => {
    setDraft({ ...emptyDraft(building, floor, x, y, 'rect'), width, height })
    setTool('select')
  }, [building, floor])

  const changeGeometry = useCallback((id: number, patch: Partial<AreaGeometry>) => {
    setDraft((d) => (d && (d.id ?? DRAFT_ID) === id ? { ...d, ...patch } : d))
  }, [])

  const select = useCallback((a: MapAreaDTO) => {
    // A press on the selected marker that did not move is a click on it. It
    // must not reload the saved version over the edits in progress.
    if (draft && (draft.id ?? DRAFT_ID) === a.id) return
    setBuilding(a.building as Building)
    setFloor(a.floor as Floor)
    setDraft({ ...a })
    setTool('select')
  }, [draft])

  async function save() {
    if (!draft || !draft.name.trim()) { toast.error('Nazwa jest wymagana'); return }
    setSaving(true)
    try {
      const isNew = draft.id === null
      const res = await fetch('/api/admin/lern-map', {
        method: isNew ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isNew ? { ...draft, id: undefined } : draft),
      })
      if (!res.ok) { toast.error('Nie udało się zapisać'); return }
      toast.success(isNew ? 'Dodano znacznik' : 'Zapisano')
      setDraft(null)
      await load()
    } finally {
      setSaving(false)
    }
  }

  async function remove(id: number) {
    if (!window.confirm('Usunąć ten znacznik? Tego nie da się cofnąć.')) return
    const res = await fetch('/api/admin/lern-map', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    if (res.ok) {
      toast.success('Usunięto')
      setDraft(null)
      await load()
    } else {
      toast.error('Nie udało się usunąć')
    }
  }

  if (areas === null) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[var(--gg-pink)]" />
      </div>
    )
  }

  const published = areas.filter((a) => a.isPublished).length
  const listed = onlyThisFloor
    ? areas.filter((a) => a.building === building && a.floor === floor)
    : areas
  const activeTool = TOOLS.find((t) => t.id === tool) ?? TOOLS[0]

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m-0 font-display text-[22px] uppercase tracking-[1px] text-[var(--gg-ink)]">
            Plan szkoły: edytor
          </h1>
          <GGMeta className="mt-0.5 block">
            {areas.length} znaczników · {published} widocznych · wybierz narzędzie i kliknij plan
          </GGMeta>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/lern-map/polaczenia" className={`${BTN} bg-[var(--gg-lime)] text-[#141118] no-underline`}>
            Połączenia
          </Link>
          <Link href="/lern-map" className={`${BTN} bg-[var(--gg-cyan)] text-[#141118] no-underline`}>
            Podgląd
          </Link>
          <Link href="/admin" className={`${BTN} bg-[var(--gg-card)] text-[var(--gg-ink)] no-underline`}>
            ← Admin
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {AVAILABLE_BUILDINGS.map((b) => (
          <button
            key={b}
            type="button"
            onClick={() => setBuilding(b)}
            className={`${BTN} ${b === building ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'}`}
          >
            {b}
          </button>
        ))}
        {FLOORS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFloor(f)}
            className={`${BTN} ${f === floor ? 'bg-[var(--gg-lime)] text-[#141118]' : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'}`}
          >
            {floorLabel(building, f)}
          </button>
        ))}

        <span aria-hidden className="mx-1 h-5 w-[2px] bg-[var(--gg-rule)]" />

        {/* The tools. One row with the floors, because switching floor and
            switching tool are the two things done between every marker. */}
        {TOOLS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTool(t.id)}
            aria-pressed={tool === t.id}
            title={t.hint}
            className={`${BTN} ${tool === t.id ? 'bg-[var(--gg-pink)] text-white' : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <AreaMap
          building={building}
          floor={floor}
          areas={shown}
          panoramas={panoramas}
          selectedId={selectedId}
          selectedPanoramaId={draft?.panoramaId ?? null}
          tool={tool}
          hint={activeTool.hint}
          onSelect={select}
          // Tapping a 360 pin while drafting links the area to it; the common
          // case is "this room is the one you see from that photo".
          onSelectPanorama={(p) => setDraft((d) => (d ? { ...d, panoramaId: p.id } : d))}
          onPlace={(x, y, t) => startDraft(x, y, t)}
          onDrawRect={drawRect}
          onChangeGeometry={changeGeometry}
          className="h-[min(72vh,700px)] w-full"
        />

        <aside className={CARD}>
          {!draft ? (
            <div className="flex flex-col gap-2">
              <p className="m-0 font-ui text-[13px] text-[var(--gg-muted)]">
                Wybierz narzędzie u góry i kliknij plan, albo kliknij istniejący znacznik, żeby go edytować.
              </p>
              <label className="flex cursor-pointer items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                <input
                  type="checkbox"
                  checked={onlyThisFloor}
                  onChange={(e) => setOnlyThisFloor(e.target.checked)}
                />
                Tylko {floorLabel(building, floor)} ({listed.length})
              </label>
              <div className="mt-1 max-h-[56vh] overflow-y-auto">
                {listed.length === 0 && (
                  <GGMeta className="block py-2">Nic tu jeszcze nie ma</GGMeta>
                )}
                {listed.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => select(a)}
                    className="flex w-full cursor-pointer items-center gap-2 border-b-2 border-dashed border-[var(--gg-rule)] py-1.5 text-left last:border-b-0 hover:bg-[var(--gg-paper)]"
                  >
                    <span
                      className={`h-3 w-3 flex-none border border-[var(--gg-edge)] ${a.shape === 'rect' ? 'rounded-[2px]' : 'rounded-full'}`}
                      style={{ background: (ROOM_TYPE_META[a.roomType as RoomType] ?? ROOM_TYPE_META.other).colour }}
                    />
                    <span className="min-w-0 flex-1 truncate font-ui text-[12px] text-[var(--gg-ink)]">
                      {a.orderIndex}. {a.name}
                    </span>
                    {!onlyThisFloor && (
                      <span className="flex-none font-mono text-[11px] font-bold uppercase text-[var(--gg-meta)]">
                        {floorLabel(a.building as Building, a.floor as Floor)}
                      </span>
                    )}
                    {!a.isPublished && (
                      <span className="flex-none font-mono text-[11px] font-bold uppercase text-[var(--gg-pink)]">
                        ukryty
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <GGMeta>
                {draft.id === null ? 'Nowy znacznik' : `Znacznik #${draft.id}`} · {Math.round(draft.x)},{Math.round(draft.y)} · {floorLabel(draft.building as Building, draft.floor as Floor)}
              </GGMeta>

              <input
                autoFocus={draft.id === null}
                className={FIELD}
                placeholder="Nazwa, np. Sala 12"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />

              <textarea
                className={`${FIELD} min-h-[92px] resize-y`}
                placeholder="Co tu jest? Np. „Matematyka i informatyka. Tu odbywają się lekcje programowania.”"
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />

              <select
                className={FIELD}
                value={draft.roomType}
                onChange={(e) => setDraft({ ...draft, roomType: e.target.value as RoomType })}
              >
                {ROOM_TYPES.map((t) => (
                  <option key={t} value={t}>{ROOM_TYPE_META[t].label}</option>
                ))}
              </select>

              <div className="flex gap-1.5">
                {(['rect', 'circle', 'pin'] as AreaShape[]).map((sh) => (
                  <button
                    key={sh}
                    type="button"
                    onClick={() => setDraft({ ...draft, shape: sh })}
                    className={`${BTN} flex-1 px-1 ${draft.shape === sh ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'}`}
                  >
                    {SHAPE_LABEL[sh]}
                  </button>
                ))}
              </div>

              {draft.shape === 'circle' && (
                <label className="flex items-center gap-2">
                  <span className={LABEL}>Promień</span>
                  <input
                    type="range"
                    min={15}
                    max={400}
                    value={draft.radius}
                    onChange={(e) => setDraft({ ...draft, radius: Number(e.target.value) })}
                    className="flex-1"
                  />
                  <span className="w-9 flex-none text-right font-num text-[13px] text-[var(--gg-ink)]">
                    {Math.round(draft.radius)}
                  </span>
                </label>
              )}

              {draft.shape === 'rect' && (
                /* Independent, because a corridor is long and thin. */
                ([
                  ['Szerokość', 'width'],
                  ['Wysokość', 'height'],
                ] as const).map(([label, field]) => (
                  <label key={field} className="flex items-center gap-2">
                    <span className={LABEL}>{label}</span>
                    <input
                      type="range"
                      min={20}
                      max={1200}
                      value={draft[field]}
                      onChange={(e) => setDraft({ ...draft, [field]: Number(e.target.value) })}
                      className="flex-1"
                    />
                    <span className="w-9 flex-none text-right font-num text-[13px] text-[var(--gg-ink)]">
                      {Math.round(draft[field])}
                    </span>
                  </label>
                ))
              )}

              {draft.shape === 'pin' && (
                <GGMeta className="block">
                  Pinezka wskazuje jeden punkt, jak cel na mapie po puzzlach. Przeciągnij ją na planie, żeby poprawić miejsce.
                </GGMeta>
              )}

              <label className="flex flex-col gap-1">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                  Widok 360 (opcjonalnie)
                </span>
                <select
                  className={FIELD}
                  value={draft.panoramaId ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, panoramaId: e.target.value ? Number(e.target.value) : null })
                  }
                >
                  <option value="">(brak)</option>
                  {panoramas
                    .filter((p) => p.building === draft.building && p.floor === draft.floor)
                    .map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                </select>
              </label>

              <label className="flex items-center gap-2">
                <span className={LABEL}>Kolejność</span>
                <input
                  type="number"
                  min={0}
                  max={999}
                  className={FIELD}
                  value={draft.orderIndex}
                  onChange={(e) => setDraft({ ...draft, orderIndex: Number(e.target.value) })}
                />
              </label>

              <label className="flex cursor-pointer items-center gap-2 font-ui text-[13px] text-[var(--gg-ink)]">
                <input
                  type="checkbox"
                  checked={draft.isPublished}
                  onChange={(e) => setDraft({ ...draft, isPublished: e.target.checked })}
                />
                Widoczny na mapie dla wszystkich
              </label>

              <div className="flex flex-wrap gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-2.5">
                <button type="button" disabled={saving} onClick={save} className={`${BTN} bg-[var(--gg-lime)] text-[#141118]`}>
                  {saving ? '…' : 'Zapisz'}
                </button>
                <button type="button" onClick={() => setDraft(null)} className={`${BTN} bg-[var(--gg-card)] text-[var(--gg-ink)]`}>
                  Anuluj
                </button>
                {draft.id !== null && (
                  <button
                    type="button"
                    onClick={() => remove(draft.id!)}
                    className={`${BTN} ml-auto bg-[var(--gg-pink)] text-white`}
                  >
                    Usuń
                  </button>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
