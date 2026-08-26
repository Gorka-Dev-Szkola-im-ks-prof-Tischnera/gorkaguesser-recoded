'use client'

import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { MapPin, Upload, CheckCircle2, Loader2, Smartphone, ChevronDown, ChevronUp, StickyNote } from 'lucide-react'
import LocationPicker from '@/features/moderation/LocationPicker'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import type { Floor } from '@/lib/constants'
import Link from 'next/link'

const TUTORIAL_STEPS = [
  {
    num: '1',
    title: 'Pobierz aplikację Polycam',
    desc: 'Pobierz darmową aplikację Polycam na telefon (iOS lub Android). To najłatwiejszy sposób na zrobienie zdjęcia 360°.',
  },
  {
    num: '2',
    title: 'Wybierz tryb 360°',
    desc: 'Otwórz Polycam i wybierz tryb "360°". Ustaw telefon w centrum pomieszczenia i powoli obróć się dookoła, trzymając telefon poziomo.',
  },
  {
    num: '3',
    title: 'Eksportuj zdjęcie',
    desc: 'Po zeskanowaniu wejdź w szczegóły projektu → Eksportuj → wybierz format JPEG lub PNG (equirectangular). Zapisz plik na telefonie.',
  },
  {
    num: '4',
    title: 'Wgraj tutaj',
    desc: 'Prześlij wyeksportowany plik poniżej. Gotowe — twoja lokacja trafi do moderatora!',
  },
]

export default function SubmitLocationPage() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [pin, setPin] = useState<{ x: number; y: number; floor: Floor } | null>(null)
  const [pickerValue, setPickerValue] = useState<{ x: number; y: number; floor: Floor }>({ x: 100, y: 100, floor: 1 })
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [tutorialOpen, setTutorialOpen] = useState(true)

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(URL.createObjectURL(file))
  }

  function handlePickerChange(x: number, y: number, floor: Floor) {
    setPickerValue({ x, y, floor })
    setPin({ x, y, floor })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const file = fileRef.current?.files?.[0]
    if (!file) { toast.error('Wybierz zdjęcie panoramiczne'); return }
    if (!pin) { toast.error('Zaznacz lokację na mapie'); return }
    if (!name.trim()) { toast.error('Wpisz nazwę lokacji'); return }

    const fd = new FormData()
    fd.append('panorama', file)
    fd.append('meta', JSON.stringify({
      name: name.trim(),
      floor: pin.floor,
      x: pin.x,
      y: pin.y,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    }))

    setSubmitting(true)
    try {
      const res = await fetch('/api/locations/submit', { method: 'POST', body: fd })
      const j = await res.json()
      if (res.ok) {
        setDone(true)
      } else {
        toast.error(j.error ?? 'Błąd przesyłania')
      }
    } finally {
      setSubmitting(false)
    }
  }

  function reset() {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null)
    setName('')
    setNotes('')
    setPin(null)
    setPickerValue({ x: 100, y: 100, floor: 1 })
    setDone(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  if (done) return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-slate-900 border border-emerald-500/30 rounded-2xl p-8 text-center space-y-4">
        <div className="flex justify-center">
          <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center">
            <CheckCircle2 className="h-8 w-8 text-emerald-400" />
          </div>
        </div>
        <h2 className="font-display text-2xl uppercase tracking-[1px] text-slate-50">Dziękujemy!</h2>
        <p className="text-slate-400">Lokacja została przesłana i czeka na zatwierdzenie przez moderatora. Pojawi się w grze po weryfikacji.</p>
        <div className="flex gap-3 pt-2">
          <button onClick={reset} className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2.5 rounded-xl transition-colors">
            Dodaj kolejną
          </button>
          <Link href="/home" className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold py-2.5 rounded-xl transition-colors text-center">
            Strona główna
          </Link>
        </div>
      </div>
    </div>
  )

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 space-y-6">

      {/* Header */}
      <div className="space-y-1">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-500/20 rounded-xl flex items-center justify-center border border-indigo-500/30">
            <MapPin className="h-5 w-5 text-indigo-400" />
          </div>
          <h1 className="font-display text-2xl uppercase tracking-[1px] text-slate-50">Dodaj lokację</h1>
        </div>
        <p className="text-slate-400 text-sm pl-13">Prześlij panoramę szkoły — po weryfikacji przez moderatora pojawi się w grze.</p>
      </div>

      {/* Tutorial */}
      <div className="bg-slate-900 border border-indigo-500/20 rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setTutorialOpen((o) => !o)}
          className="w-full flex items-center justify-between px-5 py-4 hover:bg-slate-800/40 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-indigo-500/20 rounded-lg flex items-center justify-center shrink-0">
              <Smartphone className="h-4 w-4 text-indigo-400" />
            </div>
            <div className="text-left">
              <p className="font-semibold text-slate-200 text-sm">Jak zrobić zdjęcie 360°?</p>
              <p className="text-slate-500 text-xs">Zalecamy aplikację Polycam — kliknij by rozwinąć</p>
            </div>
          </div>
          {tutorialOpen
            ? <ChevronUp className="h-4 w-4 text-slate-500 shrink-0" />
            : <ChevronDown className="h-4 w-4 text-slate-500 shrink-0" />}
        </button>

        {tutorialOpen && (
          <div className="px-5 pb-5 space-y-4 border-t border-slate-800/60">
            <div className="grid sm:grid-cols-2 gap-3 pt-4">
              {TUTORIAL_STEPS.map((step) => (
                <div key={step.num} className="flex gap-3">
                  <span className="w-6 h-6 bg-indigo-600 rounded-full text-xs font-bold text-white flex items-center justify-center shrink-0 mt-0.5">
                    {step.num}
                  </span>
                  <div>
                    <p className="text-slate-200 text-sm font-medium">{step.title}</p>
                    <p className="text-slate-500 text-xs mt-0.5 leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Polycam callout */}
            <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl px-4 py-3 flex items-start gap-3">
              <span className="text-xl shrink-0">📱</span>
              <div>
                <p className="text-indigo-300 text-sm font-semibold">Polycam — darmowa aplikacja</p>
                <p className="text-slate-400 text-xs mt-0.5">Dostępna na iOS i Android. Po otwarciu wybierz <span className="text-slate-200 font-medium">tryb 360°</span>, zeskanuj pomieszczenie, a następnie wyeksportuj jako <span className="text-slate-200 font-medium">JPEG equirectangular</span> i wgraj poniżej.</p>
              </div>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Step 1 — Upload */}
        <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 bg-indigo-600 rounded-full text-xs font-bold text-white flex items-center justify-center">1</span>
            <h2 className="font-semibold text-slate-200">Zdjęcie panoramiczne</h2>
          </div>
          <label className="block cursor-pointer">
            <div className={`border-2 border-dashed rounded-xl transition-colors ${previewUrl ? 'border-indigo-500/40' : 'border-slate-700 hover:border-indigo-500/40'} p-4 text-center`}>
              {previewUrl ? (
                <div className="flex items-center gap-3 text-sm text-slate-300">
                  <Upload className="h-4 w-4 text-indigo-400 shrink-0" />
                  <span>Zdjęcie załadowane — kliknij by zmienić</span>
                </div>
              ) : (
                <div className="space-y-1">
                  <Upload className="h-8 w-8 text-slate-500 mx-auto" />
                  <p className="text-slate-400 text-sm">Kliknij lub przeciągnij plik panoramiczny</p>
                  <p className="text-slate-600 text-xs">JPG, PNG — zalecane zdjęcia 360° (equirectangular)</p>
                </div>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={handleFile} required />
          </label>

          {previewUrl && (
            <div className="rounded-xl overflow-hidden border-2 border-[var(--gg-edge)] h-48">
              <PanoramaViewer panoramaPath={previewUrl} className="h-full w-full" />
            </div>
          )}
        </div>

        {/* Step 2 — Map pin */}
        <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 bg-indigo-600 rounded-full text-xs font-bold text-white flex items-center justify-center">2</span>
            <h2 className="font-semibold text-slate-200">Lokalizacja na mapie</h2>
          </div>
          <p className="text-slate-500 text-xs">Kliknij na rzucie piętra w miejscu, gdzie zrobiono zdjęcie. Możesz przesuwać mapę i zoomować.</p>
          <LocationPicker value={pickerValue} onChange={handlePickerChange} />
          {pin ? (
            <p className="text-emerald-400 text-xs flex items-center gap-2">
              ✓ Zaznaczono: Piętro {pin.floor}, x: {Math.round(pin.x)}, y: {Math.round(pin.y)}
              <button type="button" onClick={() => setPin(null)} className="text-slate-500 hover:text-rose-400 underline">zmień</button>
            </p>
          ) : (
            <p className="text-amber-400 text-xs">Kliknij na mapie powyżej, aby ustawić lokalizację</p>
          )}
        </div>

        {/* Step 3 — Name */}
        <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 bg-indigo-600 rounded-full text-xs font-bold text-white flex items-center justify-center">3</span>
            <h2 className="font-semibold text-slate-200">Nazwa lokacji</h2>
          </div>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="np. Sala 205, Korytarz przy bibliotece..."
            maxLength={100}
            className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] focus:border-indigo-500 rounded-xl px-4 py-2.5 text-slate-200 placeholder:text-slate-500 outline-none transition-colors"
          />
        </div>

        {/* Step 4 — Notes (optional, mod-only) */}
        <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 bg-slate-700 rounded-full text-xs font-bold text-slate-400 flex items-center justify-center">4</span>
              <h2 className="font-semibold text-slate-200">Uwagi dla moderatora</h2>
              <span className="text-xs bg-slate-800 text-slate-500 border-2 border-[var(--gg-edge)] rounded-full px-2 py-0.5">opcjonalne</span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-600">
              <StickyNote className="h-3.5 w-3.5" />
              <span className="text-xs">tylko moderatorzy zobaczą tę notatkę</span>
            </div>
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="np. zdjęcie z korytarza przy sali 204, po prawej stronie wchodząc od windy..."
            maxLength={500}
            rows={3}
            className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] focus:border-indigo-500/60 rounded-xl px-4 py-2.5 text-slate-200 placeholder:text-slate-500 outline-none transition-colors resize-none text-sm"
          />
          {notes.length > 0 && (
            <p className="text-slate-600 text-xs text-right">{notes.length}/500</p>
          )}
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          Wyślij do weryfikacji
        </button>

      </form>
    </div>
  )
}
