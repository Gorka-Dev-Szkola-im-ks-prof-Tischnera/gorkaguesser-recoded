'use client'

import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import LocationPicker from '@/features/moderation/LocationPicker'
import type { Floor } from '@/lib/constants'
import { GGIcon } from '@/components/gg'
import { TH, TAPE, FIELD_BASE, FIELD, CTA_LIME } from './styleTokens'
import type { Panorama } from './types'

/** The 'Dodaj panoramę' tab: file picker, name/floor fields, coordinate picker and upload. */
export default function PanoramaUploadTab({ onUploaded }: { onUploaded: (panorama: Panorama) => void }) {
  const [uploading, setUploading] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [pickerValue, setPickerValue] = useState<{ x: number; y: number; floor: Floor }>({ x: 100, y: 100, floor: 1 })
  const [pickerSet, setPickerSet] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    setPickerSet(false)
  }

  function handlePickerChange(x: number, y: number, floor: Floor) {
    setPickerValue({ x, y, floor })
    setPickerSet(true)
  }

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const file = fileRef.current?.files?.[0]
    if (!file) { toast.error('Wybierz plik'); return }
    if (!pickerSet) { toast.error('Kliknij na mapie, aby ustawić lokalizację'); return }

    const meta = {
      name: data.get('name') as string,
      floor: pickerValue.floor,
      x: pickerValue.x,
      y: pickerValue.y,
    }

    const fd = new FormData()
    fd.append('panorama', file)
    fd.append('meta', JSON.stringify(meta))

    setUploading(true)
    try {
      const res = await fetch('/api/admin/panoramas', { method: 'POST', body: fd })
      const j = await res.json()
      if (res.ok) {
        toast.success('Panorama dodana!')
        onUploaded(j)
        e.currentTarget.reset()
        setPreviewUrl(null)
        setPickerSet(false)
        setPickerValue({ x: 100, y: 100, floor: 1 })
      } else toast.error(j.error)
    } finally { setUploading(false) }
  }

  return (
    <div className="gg-surface -rotate-[0.3deg] overflow-hidden">
      <div className="gg-panel-head">
        <span className="font-num text-[13px] tracking-[2px] text-white">DODAJ PANORAMĘ</span>
        <span className={TH}>JPG / PNG · 2:1</span>
      </div>
      <form onSubmit={handleUpload} className="space-y-4 p-4 sm:p-5">
        <label className="gg-graph flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 border-[3px] border-dashed border-[var(--gg-sketch)] p-4 text-center">
          <GGIcon group="nature" name="mountain" size={42} ink className="opacity-70" />
          <span className="font-ui text-sm font-bold text-[var(--gg-ink)]">
            {previewUrl ? 'Plik wybrany — wybierz ponownie, aby zmienić' : 'Wgraj plik equirectangular 2:1'}
          </span>
          <span className="gg-meta">JPG / PNG · MAX 20 MB</span>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            required
            onChange={handleFileSelect}
            className="mt-1 max-w-full cursor-pointer font-mono text-[11px] text-[var(--gg-muted)] file:mr-3 file:cursor-pointer file:border-2 file:border-[var(--gg-edge)] file:bg-[var(--gg-yellow)] file:px-3 file:py-1.5 file:font-mono file:text-[10px] file:font-bold file:uppercase file:tracking-[1px] file:text-[#141118]"
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="gg-meta">NAZWA LOKACJI</span>
            <input id="name" name="name" required placeholder="np. Sala 205" className={`${FIELD_BASE} font-ui text-sm font-bold`} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="gg-meta">PIĘTRO</span>
            <input id="floor" name="floor" type="number" min={1} max={5} defaultValue={1} required className={FIELD} />
          </label>
        </div>

        {/* Coordinate picker — pan, zoom, click to set location */}
        <div className="flex flex-col gap-1.5">
          <span className="gg-meta">LOKALIZACJA NA MAPIE — PRZECIĄGNIJ = PAN, SCROLL = ZOOM, KLIK = PINEZKA</span>
          <LocationPicker value={pickerValue} onChange={handlePickerChange} />
          {pickerSet
            ? <span className={`${TAPE} self-start bg-[var(--gg-lime)] text-[#141118]`}>PIĘTRO {pickerValue.floor} · x {Math.round(pickerValue.x)} · y {Math.round(pickerValue.y)}</span>
            : <span className={`${TAPE} self-start bg-[var(--gg-yellow)] text-[#141118]`}>USTAW PINEZKĘ CELU NA MAPIE</span>}
        </div>

        <button type="submit" disabled={uploading} className={CTA_LIME}>
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="ui" name="arrow-up" size={16} />}
          Dodaj do gry
        </button>
      </form>
    </div>
  )
}
