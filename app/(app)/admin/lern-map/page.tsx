'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { GGMeta } from '@/components/gg'
import AreaMap from '@/features/explore/AreaMap'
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
 * ── Why it is shaped like this ──────────────────────────────────────────────
 * The whole Eksploruj feature is gated on roughly thirty short Polish
 * descriptions that do not exist yet. So the editor's only real requirement is
 * that writing thirty of them is an evening: tap the plan to drop an area, type
 * a name and a description in the panel beside it, save, tap the next spot.
 * No modal stack, no separate create page, everything editable in place.
 */

const CARD =
  'rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3.5 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]'
const FIELD =
  'w-full border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] text-[var(--gg-ink)] px-2.5 py-1.5 font-ui text-[13px] text-[var(--gg-ink)] outline-none focus:border-[var(--gg-pink)]'
/* No colour here: every caller pairs it with a background, and the ink has to
   follow that background rather than being hardcoded dark — on the bright chips
   it is near-black, on the neutral ones it is the theme's ink, and hardcoding
   either one made the other unreadable in the opposite colour scheme. */
const BTN =
  'cursor-pointer border-[3px] border-[var(--gg-edge)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] disabled:cursor-not-allowed disabled:opacity-50'

type Draft = Omit<MapAreaDTO, 'id'> & { id: number | null }

function emptyDraft(building: Building, floor: Floor, x: number, y: number): Draft {
  return {
    id: null,
    building,
    floor,
    x,
    y,
    radius: 60,
    // A classroom is a box, and "classroom" is the default room type, so the
    // default shape should agree with it rather than making every new area a
    // two-step edit.
    shape: 'rect',
    width: 160,
    height: 120,
    panoramaId: null,
    name: '',
    description: '',
    roomType: 'classroom',
    orderIndex: 0,
    isPublished: false,
  }
}

export default function AdminLernMapPage() {
  const [areas, setAreas] = useState<MapAreaDTO[] | null>(null)
  const [panoramas, setPanoramas] = useState<ExplorePanoramaDTO[]>([])
  const [building, setBuilding] = useState<Building>(AVAILABLE_BUILDINGS[0])
  const [floor, setFloor] = useState<Floor>(1)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    // The public route already returns the placed 360s, which is exactly what
    // the "stoi przy panoramie" picker needs — no second admin endpoint.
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

  useEffect(() => { void load() }, [load])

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
      toast.success(isNew ? 'Dodano obszar' : 'Zapisano')
      setDraft(null)
      await load()
    } finally {
      setSaving(false)
    }
  }

  async function remove(id: number) {
    const res = await fetch('/api/admin/lern-map', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    if (res.ok) {
      toast.success('Usunięto')
      setDraft(null)
      await load()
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

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m-0 font-display text-[22px] uppercase tracking-[1px] text-[var(--gg-ink)]">
            Plan szkoły — edytor
          </h1>
          <GGMeta className="mt-0.5 block">
            {areas.length} obszarów · {published} opublikowanych · stuknij plan, aby dodać
          </GGMeta>
        </div>
        <div className="flex gap-2">
          <Link href="/lern-map" className={`${BTN} bg-[var(--gg-cyan)] text-[#141118] no-underline`}>
            Podgląd
          </Link>
          <Link href="/admin" className={`${BTN} bg-[var(--gg-card)] text-[var(--gg-ink)] no-underline`}>
            ← Admin
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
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
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <AreaMap
          building={building}
          floor={floor}
          areas={areas}
          panoramas={panoramas}
          selectedId={draft?.id ?? null}
          selectedPanoramaId={draft?.panoramaId ?? null}
          onSelect={(a) => setDraft({ ...a })}
          // Tapping a 360 pin while drafting links the area to it — the common
          // case is "this room is the one you see from that photo".
          onSelectPanorama={(p) => setDraft((d) => (d ? { ...d, panoramaId: p.id } : d))}
          onPlace={(x, y) => setDraft(emptyDraft(building, floor, x, y))}
          className="h-[min(66vh,620px)] w-full"
        />

        <aside className={CARD}>
          {!draft ? (
            <div className="flex flex-col gap-2">
              <p className="m-0 font-ui text-[13px] text-[var(--gg-muted)]">
                Stuknij plan, żeby dodać obszar, albo kliknij istniejący, żeby go edytować.
              </p>
              <div className="mt-1 max-h-[52vh] overflow-y-auto">
                {areas.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setBuilding(a.building as Building)
                      setFloor(a.floor as Floor)
                      setDraft({ ...a })
                    }}
                    className="flex w-full items-center gap-2 border-b-2 border-dashed border-[var(--gg-rule)] py-1.5 text-left last:border-b-0"
                  >
                    <span
                      className="h-3 w-3 flex-none rounded-full border border-[var(--gg-edge)]"
                      style={{ background: (ROOM_TYPE_META[a.roomType as RoomType] ?? ROOM_TYPE_META.other).colour }}
                    />
                    <span className="min-w-0 flex-1 truncate font-ui text-[12px] text-[var(--gg-ink)]">
                      {a.orderIndex}. {a.name}
                    </span>
                    {!a.isPublished && (
                      <span className="flex-none font-mono text-[8px] font-bold uppercase text-[var(--gg-meta)]">
                        szkic
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <GGMeta>
                {draft.id === null ? 'Nowy obszar' : `Obszar #${draft.id}`} · {Math.round(draft.x)},{Math.round(draft.y)}
              </GGMeta>

              <input
                className={FIELD}
                placeholder="Nazwa, np. Sala 12"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />

              <textarea
                className={`${FIELD} min-h-[92px] resize-y`}
                placeholder="Co tu jest? Np. „Matematyka i informatyka. Pan Bekier ma tu lekcje w środy.”"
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
                {(['rect', 'circle'] as AreaShape[]).map((sh) => (
                  <button
                    key={sh}
                    type="button"
                    onClick={() => setDraft({ ...draft, shape: sh })}
                    className={`${BTN} flex-1 ${draft.shape === sh ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'}`}
                  >
                    {sh === 'rect' ? '▭ Prostokąt' : '◯ Koło'}
                  </button>
                ))}
              </div>

              {draft.shape === 'circle' ? (
                <label className="flex items-center gap-2">
                  <span className="w-[86px] flex-none font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                    Promień
                  </span>
                  <input
                    type="range"
                    min={15}
                    max={300}
                    value={draft.radius}
                    onChange={(e) => setDraft({ ...draft, radius: Number(e.target.value) })}
                    className="flex-1"
                  />
                  <span className="w-9 flex-none text-right font-num text-[13px] text-[var(--gg-ink)]">
                    {Math.round(draft.radius)}
                  </span>
                </label>
              ) : (
                /* Independent, because a corridor is long and thin. */
                ([
                  ['Szerokość', 'width'],
                  ['Wysokość', 'height'],
                ] as const).map(([label, field]) => (
                  <label key={field} className="flex items-center gap-2">
                    <span className="w-[86px] flex-none font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                      {label}
                    </span>
                    <input
                      type="range"
                      min={20}
                      max={800}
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

              <label className="flex flex-col gap-1">
                <span className="font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                  Widok 360 (opcjonalnie)
                </span>
                <select
                  className={FIELD}
                  value={draft.panoramaId ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, panoramaId: e.target.value ? Number(e.target.value) : null })
                  }
                >
                  <option value="">— brak —</option>
                  {panoramas
                    .filter((p) => p.building === draft.building && p.floor === draft.floor)
                    .map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                </select>
              </label>

              <label className="flex items-center gap-2">
                <span className="w-[86px] flex-none font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                  Kolejność
                </span>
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
                Opublikowany (widoczny dla wszystkich)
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
