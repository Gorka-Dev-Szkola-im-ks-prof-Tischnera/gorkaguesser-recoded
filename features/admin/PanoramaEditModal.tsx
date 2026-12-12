'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import LocationPicker from '@/features/moderation/LocationPicker'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import type { Floor } from '@/lib/constants'
import type { BrokenLinkDTO } from '@/lib/panoramaLinkTypes'
import { FIELD_BASE, TAPE, MICRO_BTN, CTA_LIME } from './styleTokens'
import type { Panorama } from './types'

/**
 * After a move, the walk links that no longer fit the plan (a "walk" now
 * between floors, a line now through a wall). Eksploruj already skips them;
 * this tells the admin and offers to remove them in one go.
 */
function warnBrokenLinks(broken: BrokenLinkDTO[]) {
  if (broken.length === 0) return
  const removeAll = async () => {
    let failed = 0
    for (const b of broken) {
      const res = await fetch(`/api/admin/panorama-links/${b.id}`, { method: 'DELETE' }).catch(() => null)
      if (!res || (!res.ok && res.status !== 404)) failed++
    }
    if (failed > 0) toast.error(`Nie udało się usunąć: ${failed}. Spróbuj w Połączeniach.`)
    else toast.success(`Usunięto połączenia: ${broken.length}`)
  }
  toast.warning(`Połączenia do poprawy po przesunięciu: ${broken.length}`, {
    id: 'gg-broken-links',
    description: `${broken.map((b) => `Do „${b.otherName}”: ${b.message}`).join(' ')} Eksploruj ich nie pokazuje. Popraw je w Połączeniach albo usuń.`,
    duration: 20_000,
    action: { label: 'Usuń je', onClick: () => void removeAll() },
  })
}

function parseValidFloors(p: Panorama): number[] {
  const vf = (() => { try { return JSON.parse(p.validFloors ?? '[]') } catch { return [] } })()
  return Array.isArray(vf) && vf.length > 0 ? vf : [p.floor]
}

/** Full-screen panorama editor overlay — mounted only while `panorama` is open, so its form state starts fresh every time. */
export default function PanoramaEditModal({
  panorama,
  onClose,
  onSaved,
}: {
  panorama: Panorama
  onClose: () => void
  onSaved: (updated: Panorama) => void
}) {
  const [editName, setEditName] = useState(panorama.name)
  const [editPickerValue, setEditPickerValue] = useState<{ x: number; y: number; floor: Floor }>({ x: panorama.x, y: panorama.y, floor: panorama.floor as Floor })
  const [editSaving, setEditSaving] = useState(false)
  const [editMultiFloor, setEditMultiFloor] = useState(() => parseValidFloors(panorama).length > 1)
  const [editValidFloors, setEditValidFloors] = useState<number[]>(() => parseValidFloors(panorama))

  function toggleEditFloor(floor: number) {
    setEditValidFloors((prev) =>
      prev.includes(floor) ? prev.filter((f) => f !== floor) : [...prev, floor].sort()
    )
  }

  async function handleEditSave() {
    setEditSaving(true)
    try {
      const validFloors = editMultiFloor && editValidFloors.length > 0
        ? editValidFloors
        : [editPickerValue.floor]
      const res = await fetch(`/api/admin/panoramas/${panorama.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editName, floor: editPickerValue.floor, x: editPickerValue.x, y: editPickerValue.y, validFloors }),
      })
      if (res.ok) {
        const { brokenLinks, ...updated } = (await res.json()) as Panorama & { brokenLinks?: BrokenLinkDTO[] }
        onSaved(updated)
        toast.success('Zapisano')
        warnBrokenLinks(Array.isArray(brokenLinks) ? brokenLinks : [])
        onClose()
      } else {
        const j = await res.json()
        toast.error(j.error ?? 'Błąd zapisu')
      }
    } finally {
      setEditSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[rgb(11_7_19_/_0.88)]">
      <div className="flex shrink-0 items-center gap-3 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-4 py-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Zamknij edycję"
          className="cursor-pointer border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]"
        >
          ×
        </button>
        <h2 className="flex-1 truncate font-display text-lg uppercase tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-purple)' }}>
          Edytuj: {panorama.name}
        </h2>
        <button
          type="button"
          onClick={handleEditSave}
          disabled={editSaving}
          className={CTA_LIME}
        >
          {editSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Zapisz
        </button>
      </div>
      <div className="flex flex-1 flex-col overflow-hidden lg:flex-row">
        {/* Panorama preview */}
        <div className="relative min-h-48 flex-1">
          <PanoramaViewer panoramaPath={panorama.panoramaPath} className="h-full w-full" />
        </div>
        {/* Edit controls */}
        <div className="flex w-full shrink-0 flex-col gap-4 overflow-y-auto border-t-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-4 lg:w-80 lg:border-t-0 lg:border-l-[3px]">
          <label className="flex flex-col gap-1.5">
            <span className="gg-meta">NAZWA LOKACJI</span>
            <input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              maxLength={100}
              className={`${FIELD_BASE} font-ui text-sm font-bold`}
            />
          </label>
          <div className="flex flex-col gap-1.5">
            <span className="gg-meta">LOKALIZACJA NA MAPIE</span>
            <LocationPicker value={editPickerValue} onChange={(x, y, floor) => {
              setEditPickerValue({ x, y, floor })
              if (!editMultiFloor) setEditValidFloors([floor])
            }} />
            <span className={`${TAPE} self-start bg-[var(--gg-lime)] text-[#141118]`}>
              PIĘTRO {editPickerValue.floor} · x {Math.round(editPickerValue.x)} · y {Math.round(editPickerValue.y)}
            </span>
          </div>
          {/* Multi-floor checkbox */}
          <div className="space-y-2.5">
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={editMultiFloor}
                onChange={(e) => {
                  setEditMultiFloor(e.target.checked)
                  if (e.target.checked && !editValidFloors.includes(editPickerValue.floor)) {
                    setEditValidFloors([editPickerValue.floor])
                  }
                }}
                className="h-4 w-4 accent-[var(--gg-lime)]"
              />
              <span className="font-ui text-[13px] font-bold text-[var(--gg-muted)]">Obowiązuje na wielu piętrach</span>
            </label>
            {editMultiFloor && (
              <div className="space-y-2 border-l-[3px] border-dashed border-[var(--gg-sketch)] pl-3">
                <span className="gg-meta">PIĘTRA, NA KTÓRYCH PIN JEST POPRAWNY</span>
                <div className="flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5].map((floor) => (
                    <button
                      key={floor}
                      type="button"
                      aria-pressed={editValidFloors.includes(floor)}
                      onClick={() => toggleEditFloor(floor)}
                      className={`${MICRO_BTN} px-3 py-1.5 ${
                        editValidFloors.includes(floor) ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-track)] text-[var(--gg-muted)]'
                      }`}
                    >
                      P{floor}
                    </button>
                  ))}
                </div>
                {editValidFloors.length > 0 && (
                  <span className="gg-meta">AKTYWNE: {editValidFloors.map((f) => `P${f}`).join(', ')}</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
