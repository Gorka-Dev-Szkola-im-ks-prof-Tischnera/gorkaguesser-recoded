'use client'

import { useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { FIELD_BASE, FIELD, SELECT, MODAL_SCRIM, MODAL_BOX, CTA_LIME, SKETCH_BTN } from './styleTokens'
import type { AdminCosmetic } from './types'

/** The add/edit cosmetic form modal — the largest single form on the admin screen. */
export default function CosmeticFormModal({
  cosmetic,
  setCosmetics,
  onClose,
}: {
  cosmetic: AdminCosmetic | null
  setCosmetics: Dispatch<SetStateAction<AdminCosmetic[]>>
  onClose: () => void
}) {
  const editingCosmetic = cosmetic
  const [savingCosmetic, setSavingCosmetic] = useState(false)
  const [cosImagePreview, setCosImagePreview] = useState<string | null>(null)
  const [cosParticlePreview, setCosParticlePreview] = useState<string | null>(null)
  const [cosCategory, setCosCategory] = useState<string>(editingCosmetic?.category ?? 'avatar_frame')
  const cosFileRef = useRef<HTMLInputElement>(null)
  const cosParticleFileRef = useRef<HTMLInputElement>(null)

  async function handleSaveCosmetic(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSavingCosmetic(true)
    try {
      const form = new FormData(e.currentTarget)
      if (cosFileRef.current?.files?.[0]) {
        form.set('imageFile', cosFileRef.current.files[0])
      }
      if (cosParticleFileRef.current?.files?.[0]) {
        form.set('particleFile', cosParticleFileRef.current.files[0])
      }
      const url = editingCosmetic ? `/api/admin/cosmetics/${editingCosmetic.id}` : '/api/admin/cosmetics'
      const method = editingCosmetic ? 'PUT' : 'POST'
      const res = await fetch(url, { method, body: form })
      const j = await res.json()
      if (res.ok) {
        toast.success(editingCosmetic ? 'Zaktualizowano' : 'Dodano kosmetyk')
        setCosmetics((prev) => editingCosmetic
          ? prev.map((c) => c.id === j.id ? j : c)
          : [j, ...prev]
        )
        onClose()
      } else {
        toast.error(j.error)
      }
    } finally {
      setSavingCosmetic(false)
    }
  }

  return (
    <div className={MODAL_SCRIM}>
      <div className={`${MODAL_BOX} max-h-[90vh] w-full max-w-lg overflow-y-auto`}>
        <div className="gg-panel-head sticky top-0 z-10">
          <span className="font-display text-lg tracking-[1px] text-white" style={{ textShadow: '2px 2px 0 var(--gg-lime)' }}>
            {editingCosmetic ? 'Edytuj kosmetyk' : 'Nowy przedmiot'}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="cursor-pointer border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]"
          >
            ×
          </button>
        </div>
        <form onSubmit={handleSaveCosmetic} className="space-y-3.5 p-5">
          <div className="grid grid-cols-2 gap-3">
            <label className="col-span-2 flex flex-col gap-1.5">
              <span className="gg-meta">NAZWA</span>
              <input name="name" required defaultValue={editingCosmetic?.name} className={`${FIELD_BASE} font-ui text-sm font-bold`} />
            </label>
            <label className="col-span-2 flex flex-col gap-1.5">
              <span className="gg-meta">OPIS</span>
              <input name="description" required defaultValue={editingCosmetic?.description} className={`${FIELD_BASE} font-ui text-sm`} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="gg-meta">IKONA (EMOJI)</span>
              <input name="icon" defaultValue={editingCosmetic?.icon ?? '📦'} className={FIELD} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="gg-meta">KATEGORIA</span>
              <select name="category" required value={cosCategory} onChange={(e) => setCosCategory(e.target.value)} className={SELECT}>
                <option value="avatar_frame">Ramka avatara</option>
                <option value="profile_theme">Motyw profilu</option>
                <option value="boost">Boost</option>
                <option value="title">Tytuł</option>
                <option value="unlock">Odblokowanie</option>
                <option value="features">Funkcja (animacja)</option>
                <option value="cosmetic">Kosmetyk</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="gg-meta">TYP PRZEDMIOTU</span>
              <select name="itemType" required defaultValue={editingCosmetic?.itemType ?? 'cosmetic'} className={SELECT}>
                <option value="cosmetic">Kosmetyk</option>
                <option value="consumable">Konsumable</option>
                <option value="unlock">Odblokowanie</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="gg-meta">CENA</span>
              <input name="price" type="number" min={0} required defaultValue={editingCosmetic?.price ?? 100} className={FIELD} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="gg-meta">WALUTA</span>
              <select name="currency" required defaultValue={editingCosmetic?.currency ?? 'coins'} className={SELECT}>
                <option value="coins">Monety</option>
                <option value="gems">Gemy</option>
              </select>
            </label>
            <label className="col-span-2 flex flex-col gap-1.5">
              <span className="gg-meta">OBRAZ (PNG/GIF — OPCJONALNIE)</span>
              {cosImagePreview && <img src={cosImagePreview} alt="" className="h-16 self-start border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] object-contain p-1" />}
              {!cosImagePreview && editingCosmetic?.imageUrl && <img src={editingCosmetic.imageUrl} alt="" className="h-16 self-start border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] object-contain p-1" />}
              <input ref={cosFileRef} type="file" accept="image/*" className={`${FIELD} cursor-pointer file:mr-3 file:cursor-pointer file:border-2 file:border-[var(--gg-edge)] file:bg-[var(--gg-yellow)] file:px-3 file:py-1 file:font-mono file:text-[10px] file:font-bold file:uppercase file:tracking-[1px] file:text-[#141118]`} onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) setCosImagePreview(URL.createObjectURL(f))
              }} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="gg-meta">RZADKOŚĆ</span>
              <select name="rarity" defaultValue={editingCosmetic?.rarity ?? 'common'} className={SELECT}>
                <option value="common">Zwykły</option>
                <option value="uncommon">Niezwykły</option>
                <option value="rare">Rzadki</option>
                <option value="epic">Epicki</option>
                <option value="legendary">Legendarny</option>
                <option value="limited">Limited Edition</option>
              </select>
            </label>
            {cosCategory === 'title' && (
              <label className="flex flex-col gap-1.5">
                <span className="gg-meta">EFEKT TYTUŁU</span>
                <select name="titleEffect" defaultValue={editingCosmetic?.titleEffect ?? ''} className={SELECT}>
                  <option value="">Brak efektu</option>
                  <option value="glow">Glow (świecący)</option>
                  <option value="shiny">Shiny (lśniący)</option>
                  <option value="rainbow">Rainbow (tęczowy)</option>
                  <option value="particles">Particles (cząsteczki)</option>
                </select>
              </label>
            )}
            <div className="flex flex-col gap-1.5">
              <span className="gg-meta">KOLOR CZĄSTECZEK (HEX)</span>
              <div className="flex gap-2">
                <input name="particleColor" defaultValue={editingCosmetic?.particleColor ?? ''} placeholder="#a78bfa" className={`${FIELD} flex-1`} />
                <input
                  type="color"
                  aria-label="Wybierz kolor cząsteczek"
                  defaultValue={editingCosmetic?.particleColor ?? '#a78bfa'}
                  onChange={(e) => { const el = document.querySelector('input[name=particleColor]') as HTMLInputElement; if (el) el.value = e.target.value }}
                  className="h-11 w-12 flex-none cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] p-1 shadow-[2px_2px_0_var(--gg-shadow)]"
                />
              </div>
            </div>
            <label className="col-span-2 flex flex-col gap-1.5">
              <span className="gg-meta">OBRAZ CZĄSTECZEK (PNG — OPCJONALNIE)</span>
              {cosParticlePreview && <img src={cosParticlePreview} alt="" className="h-8 self-start border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] object-contain p-1" />}
              {!cosParticlePreview && editingCosmetic?.particleImageUrl && <img src={editingCosmetic.particleImageUrl} alt="" className="h-8 self-start border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] object-contain p-1" />}
              <input ref={cosParticleFileRef} type="file" accept="image/png,image/gif,image/webp" className={`${FIELD} cursor-pointer file:mr-3 file:cursor-pointer file:border-2 file:border-[var(--gg-edge)] file:bg-[var(--gg-yellow)] file:px-3 file:py-1 file:font-mono file:text-[10px] file:font-bold file:uppercase file:tracking-[1px] file:text-[#141118]`} onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) setCosParticlePreview(URL.createObjectURL(f))
              }} />
            </label>
            <div className="col-span-2 flex flex-wrap items-center gap-x-4 gap-y-2.5 border-y-2 border-dashed border-[var(--gg-rule)] py-3">
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" name="isDailyFree" value="true" defaultChecked={editingCosmetic?.isDailyFree} className="h-4 w-4 accent-[var(--gg-lime)]" />
                <span className="font-ui text-[12px] font-bold text-[var(--gg-muted)]">Darmowy dzienny</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" name="isPermanent" value="true" defaultChecked={(editingCosmetic as AdminCosmetic & { isPermanent?: boolean })?.isPermanent} className="h-4 w-4 accent-[var(--gg-lime)]" />
                <span className="font-ui text-[12px] font-bold text-[var(--gg-muted)]">Stały (zawsze w sklepie)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  name="isLimitedEdition"
                  value="true"
                  defaultChecked={(editingCosmetic as AdminCosmetic & { isLimitedEdition?: boolean })?.isLimitedEdition}
                  className="h-4 w-4 accent-[var(--gg-pink)]"
                  onChange={(e) => {
                    const el = document.getElementById('limitedUntilField') as HTMLDivElement | null
                    if (el) el.style.display = e.target.checked ? 'block' : 'none'
                  }}
                />
                <span className="font-ui text-[12px] font-bold text-[var(--gg-muted)]">Limitowana edycja <span className="text-[var(--gg-pink)]">(tylko admin)</span></span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" name="isActive" value="true" defaultChecked={editingCosmetic?.isActive ?? true} className="h-4 w-4 accent-[var(--gg-lime)]" />
                <span className="font-ui text-[12px] font-bold text-[var(--gg-muted)]">Aktywny</span>
              </label>
            </div>
            <div
              id="limitedUntilField"
              className="col-span-2 space-y-1.5"
              style={{ display: (editingCosmetic as AdminCosmetic & { isLimitedEdition?: boolean })?.isLimitedEdition ? 'block' : 'none' }}
            >
              <span className="gg-meta">DOSTĘPNY DO (WYGAŚNIĘCIE OFERTY)</span>
              <input
                name="limitedUntil"
                type="datetime-local"
                defaultValue={(editingCosmetic as AdminCosmetic & { limitedUntil?: string })?.limitedUntil?.slice(0, 16) ?? ''}
                className={FIELD}
              />
              <span className="gg-meta">ZOSTAW PUSTE, ABY OFERTA NIE WYGASAŁA</span>
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="submit" disabled={savingCosmetic} className={`${CTA_LIME} flex-1`}>
              {savingCosmetic ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {editingCosmetic ? 'Zapisz zmiany' : 'Dodaj'}
            </button>
            <button type="button" onClick={onClose} className={SKETCH_BTN}>
              Anuluj
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
