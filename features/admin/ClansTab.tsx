'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { CTA_PINK, FIELD, META_LINE, MICRO_BTN, ROW, TAPE, TH } from './styleTokens'

interface AdminClan {
  id: number
  slug: string
  name: string
  color: string
  motto: string
  isActive: boolean
  tiers: number
  members: number
  points: number
}

/** A few colours that read well behind white text, so a new class is one click. */
const SWATCHES = ['#FF3D9A', '#7B2FF2', '#22C9E0', '#8FD41F', '#FF6B1A', '#FFD02E', '#E5484D', '#0FA394']

/** The 'Klasy' tab: add school classes, recolour them, archive old years. */
export default function ClansTab() {
  const [clans, setClans] = useState<AdminClan[] | null>(null)
  const [season, setSeason] = useState(1)
  const [name, setName] = useState('')
  const [color, setColor] = useState(SWATCHES[0])
  const [motto, setMotto] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    fetch('/api/admin/clans')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return
        setClans(d.clans)
        setSeason(d.season)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await fetch('/api/admin/clans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), color, motto: motto.trim() }),
      })
      const j = await res.json()
      if (!res.ok) {
        toast.error(j.error)
        return
      }
      toast.success(`Dodano klasę ${j.clan.name} z karnetem 10 nagród`)
      setName('')
      setMotto('')
      load()
    } finally {
      setBusy(false)
    }
  }

  async function patch(id: number, data: Record<string, unknown>, ok: string) {
    const res = await fetch(`/api/admin/clans/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (res.ok) {
      toast.success(ok)
      load()
    } else {
      toast.error((await res.json().catch(() => ({}))).error ?? 'Nie udało się zapisać')
    }
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[360px_1fr]">
      <form onSubmit={create} className="-rotate-[0.2deg] space-y-3 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-4 shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
        <span className="gg-meta">Nowa klasa</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="np. 2B, 3TL, 1A" maxLength={12} className={FIELD} />
        <input value={motto} onChange={(e) => setMotto(e.target.value)} placeholder="motto (opcjonalnie)" maxLength={80} className={FIELD} />
        <div className="flex flex-wrap gap-2">
          {SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Kolor ${c}`}
              aria-pressed={color === c}
              onClick={() => setColor(c)}
              className="h-8 w-8 cursor-pointer border-[3px] border-[var(--gg-edge)]"
              style={{ background: c, outline: color === c ? '3px solid var(--gg-ink)' : 'none', outlineOffset: 2 }}
            />
          ))}
        </div>
        <p className={META_LINE}>
          Nazwy nie da się potem zmienić: jest w adresie strony i w tytułach klasy. Karnet 10 nagród powstaje od razu,
          inny dla każdej klasy.
        </p>
        <button type="submit" disabled={busy || !name.trim()} className={CTA_PINK}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Dodaj klasę'}
        </button>
      </form>

      <div className="overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
        <div className="gg-panel-head flex items-center gap-3">
          <span className={`${TH} flex-1`}>Klasa</span>
          <span className={`${TH} w-16 text-right`}>Osób</span>
          <span className={`${TH} w-24 text-right`}>Pkt sez. {season}</span>
          <span className={`${TH} w-[150px]`} />
        </div>
        {clans === null ? (
          <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-[var(--gg-pink)]" /></div>
        ) : clans.length === 0 ? (
          <p className={`${META_LINE} p-6 text-center`}>BRAK KLAS. DODAJ PIERWSZĄ PO LEWEJ.</p>
        ) : (
          clans.map((c) => (
            <div key={c.id} className={`${ROW} ${c.isActive ? '' : 'opacity-55'}`}>
              <span className="flex min-w-0 flex-1 items-center gap-2.5">
                <label className="relative h-8 w-10 flex-none cursor-pointer border-[3px] border-[var(--gg-edge)]" style={{ background: c.color }} title="Zmień kolor">
                  {/* Uncontrolled and saved on blur: the picker fires a change
                      for every pixel the mouse drags across. */}
                  <input
                    type="color"
                    defaultValue={c.color}
                    onBlur={(e) => {
                      if (e.target.value.toLowerCase() !== c.color.toLowerCase()) patch(c.id, { color: e.target.value }, 'Zmieniono kolor')
                    }}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </label>
                <Link href={`/klasy/${c.slug}`} className="font-ui text-[14px] font-bold text-[var(--gg-ink)] no-underline hover:text-[var(--gg-pink)]">
                  {c.name}
                </Link>
                {!c.isActive && <span className={`${TAPE} bg-[var(--gg-track)] text-[var(--gg-ink)]`}>archiwum</span>}
                {c.tiers < 10 && <span className={`${TAPE} bg-[var(--gg-yellow)] text-[#141118]`}>karnet {c.tiers}/10</span>}
              </span>
              <span className="w-16 text-right font-num text-[13px] text-[var(--gg-ink)]">{c.members}</span>
              <span className="w-24 text-right font-num text-[13px] text-[var(--gg-ink)]">{c.points.toLocaleString('pl-PL')}</span>
              <span className="flex w-[150px] justify-end gap-1.5">
                {c.tiers < 10 && (
                  <button type="button" onClick={() => patch(c.id, { rebuildTrack: true }, 'Uzupełniono karnet')} className={`${MICRO_BTN} bg-[var(--gg-yellow)] px-2 py-1 text-[#141118]`}>
                    Uzupełnij
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => patch(c.id, { isActive: !c.isActive }, c.isActive ? 'Zarchiwizowano' : 'Przywrócono')}
                  className={`${MICRO_BTN} px-2 py-1 ${c.isActive ? 'bg-[var(--gg-paper)] text-[var(--gg-ink)]' : 'bg-[var(--gg-lime)] text-[#141118]'}`}
                >
                  {c.isActive ? 'Archiwizuj' : 'Przywróć'}
                </button>
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
