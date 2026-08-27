'use client'

import { useRef, useState } from 'react'
import { toast } from 'sonner'
import LocationPicker from '@/features/moderation/LocationPicker'
import PanoramaViewer from '@/features/game/PanoramaViewer'
import type { Floor } from '@/lib/constants'
import Link from 'next/link'
import { ggIcon, ggPanoStrip } from '@/lib/ggAssets'
import {
  GGHeading,
  GGLabel,
  GGMeta,
  GGStepNumber,
  GGSticker,
  GGSurface,
} from '@/components/gg'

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

const FIELD_CLASS =
  'w-full border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] px-[15px] py-3 text-[var(--gg-ink)] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)] focus:shadow-[0_0_0_3px_rgb(255_61_154_/_0.25)]'

/** A numbered row: die-cut step badge on the left, the control on the right. */
function Step({
  n,
  tone,
  children,
}: {
  n: number
  tone: 'pink' | 'yellow' | 'lime' | 'purple'
  children: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-3.5">
      <GGStepNumber n={n} tone={tone} size={42} className={n % 2 === 0 ? 'rotate-[4deg]' : ''} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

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
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <GGSurface tilt="l" className="w-full max-w-md p-8 text-center">
        <div className="flex justify-center">
          <GGSticker art="blobCelebrate" rotate={-6} float={3.8} className="w-[110px]" />
        </div>
        <GGHeading level={2} className="mt-3" style={{ textShadow: '3px 3px 0 var(--gg-lime)' }}>
          Dziękujemy!
        </GGHeading>
        <p className="mx-auto mt-3 max-w-sm font-ui text-sm leading-relaxed text-[var(--gg-muted)]">
          Lokacja została przesłana i czeka na zatwierdzenie przez moderatora. Pojawi się w grze po weryfikacji.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="-rotate-1 cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-6 py-3 font-display text-base uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5"
            style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
          >
            Dodaj kolejną
          </button>
          <Link
            href="/home"
            className="gg-lift inline-flex items-center rounded-[3px] border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-5 py-3 font-ui text-[13px] font-bold uppercase tracking-[0.5px] text-[var(--gg-ink)] no-underline shadow-[3px_3px_0_var(--gg-shadow)]"
          >
            Strona główna
          </Link>
        </div>
      </GGSurface>
    </div>
  )

  return (
    <div className="mx-auto max-w-[820px] px-4 py-9 pb-24 sm:px-[clamp(1rem,4vw,2.5rem)]">

      {/* ── HEADER ─────────────────────────────────────────────────────── */}
      <div className="mb-2 flex flex-wrap items-end gap-4">
        <GGHeading level={1} className="m-0" style={{ textShadow: '3px 3px 0 var(--gg-lime)' }}>
          Dodaj lokację
        </GGHeading>
        <GGSticker art="pinTarget" rotate={-8} float={4} className="w-[54px]" />
      </div>
      <p className="m-0 mb-6 font-ui text-[15px] text-[var(--gg-muted)]">
        Wgraj własną panoramę 360° — po akceptacji moderacji trafi do gry.
      </p>

      {/* ── TUTORIAL DISCLOSURE ────────────────────────────────────────── */}
      <button
        type="button"
        onClick={() => setTutorialOpen((o) => !o)}
        aria-expanded={tutorialOpen}
        className="mb-[18px] flex w-full cursor-pointer items-center gap-3 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] px-4 py-3.5 text-left transition-colors duration-150 hover:border-[var(--gg-pink)]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ggIcon('object', 'sunglasses')} alt="" aria-hidden draggable={false} className="w-7 flex-none select-none" />
        <span className="min-w-0 flex-1">
          <span className="block font-ui text-sm font-bold text-[var(--gg-ink)]">
            Jak zrobić panoramę 360° telefonem (Polycam)?
          </span>
          <GGMeta className="mt-0.5">Darmowa aplikacja na iOS i Android</GGMeta>
        </span>
        <span aria-hidden className="flex-none font-mono text-[13px] text-[var(--gg-meta)]">
          {tutorialOpen ? '▴' : '▾'}
        </span>
      </button>

      {tutorialOpen && (
        <div className="gg-graph mb-[18px] -mt-2 border-[3px] border-[var(--gg-edge)] p-[18px] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
          <ol className="m-0 flex list-none flex-col gap-3.5 p-0">
            {TUTORIAL_STEPS.map((step) => (
              <li key={step.num} className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] font-num text-[13px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
                  {step.num}
                </span>
                <span className="min-w-0">
                  <span className="block font-ui text-sm font-bold text-[var(--gg-ink)]">{step.title}</span>
                  <span className="mt-0.5 block font-ui text-[13px] leading-relaxed text-[var(--gg-muted)]">{step.desc}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-4 mb-0 border-t-2 border-dashed border-[var(--gg-rule)] pt-3.5 font-ui text-[13px] leading-relaxed text-[var(--gg-muted)]">
            Po otwarciu Polycam wybierz <span className="font-bold text-[var(--gg-ink)]">tryb 360°</span>, zeskanuj
            pomieszczenie, a następnie wyeksportuj jako{' '}
            <span className="font-bold text-[var(--gg-ink)]">JPEG equirectangular</span> i wgraj poniżej.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-[18px]">

        {/* ── STEP 1 — panorama ─────────────────────────────────────────── */}
        <Step n={1} tone="pink">
          <label className="block cursor-pointer">
            <div className="relative flex min-h-[190px] flex-col items-center justify-center gap-2.5 overflow-hidden border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] p-5 text-center transition-colors duration-150 hover:border-[var(--gg-pink)]">
              <span
                aria-hidden
                className="absolute inset-0 opacity-35"
                style={{ background: `url('${ggPanoStrip(5)}') center / cover no-repeat` }}
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ggIcon('nature', 'mountain')}
                alt=""
                aria-hidden
                draggable={false}
                className="gg-inkart relative w-[52px] select-none opacity-70"
              />
              <span className="relative font-ui text-[15px] font-bold text-[var(--gg-ink)]">
                {previewUrl ? 'Panorama załadowana — kliknij, by zmienić' : 'Przeciągnij panoramę tutaj'}
              </span>
              <GGMeta className="relative">JPG / PNG / WEBP · MAX 50 MB · FORMAT 2:1</GGMeta>
              <span className="relative border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
                Albo wybierz plik
              </span>
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={handleFile} required />
          </label>

          {previewUrl && (
            <div className="mt-3 h-48 overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
              <PanoramaViewer panoramaPath={previewUrl} className="h-full w-full" />
            </div>
          )}
        </Step>

        {/* ── STEP 2 — map pin ──────────────────────────────────────────── */}
        <Step n={2} tone="yellow">
          <div className="gg-graph relative overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] p-2.5 shadow-[0_0_0_2px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]">
            <span className="mb-2.5 inline-block -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
              Gdzie to jest? Kliknij na planie
            </span>
            <LocationPicker value={pickerValue} onChange={handlePickerChange} />
            {pin ? (
              <p className="m-0 mt-2.5 flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-lime)]">
                ✓ Zaznaczono: piętro {pin.floor} · x {Math.round(pin.x)} · y {Math.round(pin.y)}
                <button
                  type="button"
                  onClick={() => setPin(null)}
                  className="cursor-pointer border-0 border-b-2 border-dashed border-[var(--gg-rule)] bg-transparent p-0 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
                >
                  zmień
                </button>
              </p>
            ) : (
              <p className="m-0 mt-2.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-yellow)]">
                Kliknij na mapie powyżej, aby ustawić lokalizację
              </p>
            )}
          </div>
        </Step>

        {/* ── STEP 3 — name ─────────────────────────────────────────────── */}
        <Step n={3} tone="lime">
          <label className="flex flex-col gap-1.5">
            <GGLabel>Nazwa lokacji</GGLabel>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="np. Korytarz przy sali 107"
              maxLength={100}
              className={`${FIELD_CLASS} font-ui text-[15px] font-bold`}
            />
          </label>
        </Step>

        {/* ── STEP 4 — moderator note ───────────────────────────────────── */}
        <Step n={4} tone="purple">
          <label className="flex flex-col gap-1.5">
            <GGLabel>Notka dla moderacji (opcjonalnie)</GGLabel>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="np. zdjęcie robione po lekcjach, pusta sala"
              maxLength={500}
              rows={3}
              className={`${FIELD_CLASS} resize-y font-ui text-sm`}
            />
          </label>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
            <GGMeta>Tylko moderatorzy zobaczą tę notatkę</GGMeta>
            {notes.length > 0 && <GGMeta>{notes.length}/500</GGMeta>}
          </div>
        </Step>

        {/* ── SUBMIT ────────────────────────────────────────────────────── */}
        <div className="mt-1.5 flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={submitting}
            className="-rotate-1 flex cursor-pointer items-center gap-2.5 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-7 py-3.5 font-display text-lg uppercase tracking-[1.5px] text-white shadow-[0_0_0_3px_var(--gg-halo),5px_7px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-[3px] active:translate-x-0.5 active:translate-y-1 disabled:cursor-not-allowed disabled:opacity-60"
            style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
          >
            {submitting && (
              <span
                aria-hidden
                className="h-4 w-4 flex-none border-[3px] border-white/30 border-t-white"
                style={{ animation: 'ggspin 0.9s linear infinite' }}
              />
            )}
            Wyślij do moderacji
          </button>
          <GGMeta>Panorama trafi do gry po akceptacji moderatora</GGMeta>
        </div>
      </form>
    </div>
  )
}
