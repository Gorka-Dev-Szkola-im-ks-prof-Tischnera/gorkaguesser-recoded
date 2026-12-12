'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import LocationPicker from './LocationPicker'
import type { Floor } from '@/lib/constants'
import { GGIcon, GGEmptyState } from '@/components/gg'

interface Submission {
  id: number
  name: string
  floor: number
  x: number
  y: number
  panoramaPath: string
  notes: string | null
  createdAt: string
  uploadedBy: { username: string } | null
}

/** Mono micro-caption that must keep its own casing (nicks, timestamps). */
const META_LINE = 'font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-meta)]'

/** Small die-cut icon button — the design's row actions. */
const ICON_BTN =
  'flex-none cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:scale-110 disabled:opacity-40'

export default function SubmissionsTab() {
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [loading, setLoading] = useState(true)
  const [edits, setEdits] = useState<Record<number, { name: string; floor: number; x: number; y: number }>>({})
  const [editOpen, setEditOpen] = useState<Record<number, boolean>>({})
  const [acting, setActing] = useState<Record<number, boolean>>({})
  const [rejectingId, setRejectingId] = useState<number | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  useEffect(() => {
    fetch('/api/moderate/submissions')
      .then((r) => r.json())
      .then((data) => setSubmissions(data))
      .finally(() => setLoading(false))
  }, [])

  function getEdit(s: Submission) {
    return edits[s.id] ?? { name: s.name, floor: s.floor, x: s.x, y: s.y }
  }

  function setEdit(id: number, patch: Partial<{ name: string; floor: number; x: number; y: number }>) {
    setEdits((prev) => ({
      ...prev,
      [id]: { ...getEdit(submissions.find((s) => s.id === id)!), ...prev[id], ...patch },
    }))
  }

  async function act(id: number, action: 'approve' | 'reject', reason?: string) {
    setActing((prev) => ({ ...prev, [id]: true }))
    const s = submissions.find((s) => s.id === id)!
    const e = getEdit(s)
    try {
      const res = await fetch(`/api/moderate/submissions/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...e, ...(reason && { rejectionReason: reason }) }),
      })
      if (res.ok) {
        setSubmissions((prev) => prev.filter((s) => s.id !== id))
        setRejectingId(null)
        setRejectReason('')
        toast.success(action === 'approve' ? 'Lokacja zatwierdzona!' : 'Lokacja odrzucona')
      } else {
        const j = await res.json()
        toast.error(j.error ?? 'Błąd')
      }
    } finally {
      setActing((prev) => ({ ...prev, [id]: false }))
    }
  }

  if (loading) return (
    <div className="flex justify-center py-16">
      <Loader2 className="h-7 w-7 animate-spin text-[var(--gg-pink)]" />
    </div>
  )

  if (submissions.length === 0) return (
    <div className="gg-surface mt-4 overflow-hidden">
      <GGEmptyState
        className="py-14"
        icon={<GGIcon group="nature" name="mountain" size={46} ink className="opacity-60" />}
        title="wszystko sprawdzone!"
        hint="BRAK OCZEKUJĄCYCH LOKACJI"
      />
    </div>
  )

  return (
    <div className="gg-surface mt-4 overflow-hidden">
      {/* Column header */}
      <div className="gg-panel-head">
        <span className="w-[62px] flex-none font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#9587AE]">Podgl.</span>
        <span className="flex-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#9587AE]">Nazwa</span>
        <span className="hidden w-[110px] flex-none font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#9587AE] sm:block">Pozycja</span>
        <span className="w-[74px] flex-none text-right font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#9587AE]">Akcje</span>
      </div>

      {submissions.map((s) => {
        const e = getEdit(s)
        const open = editOpen[s.id] ?? false
        const busy = acting[s.id] ?? false
        return (
          <div key={s.id} className="border-b-2 border-dashed border-[var(--gg-rule)] last:border-b-0">
            <div className="flex items-center gap-3 px-4 py-2.5">
              {/* Thumbnail */}
              <div className="relative h-[42px] w-[62px] flex-none overflow-hidden border-2 border-[var(--gg-edge)] bg-[var(--gg-track)]">
                <Image src={s.panoramaPath} alt={s.name} fill className="object-cover" unoptimized />
              </div>

              {/* Info */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">{e.name}</p>
                  <button
                    type="button"
                    onClick={() => setEditOpen((prev) => ({ ...prev, [s.id]: !open }))}
                    title={open ? 'Zwiń edycję' : 'Edytuj przed zatwierdzeniem'}
                    aria-expanded={open}
                    className={ICON_BTN}
                  >
                    <GGIcon group="fun" name="paintbrush" size={18} alt={open ? 'Zwiń edycję' : 'Edytuj'} />
                  </button>
                </div>
                <p className={META_LINE}>
                  {s.uploadedBy?.username ?? 'nieznany'} ·{' '}
                  {new Date(s.createdAt).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
                <p className={`${META_LINE} sm:hidden`}>
                  PIĘTRO {e.floor} · x {Math.round(e.x)} · y {Math.round(e.y)}
                </p>
                {s.notes && (
                  <p className="mt-1 border-2 border-dashed border-[var(--gg-sketch)] px-2 py-1 font-ui text-[12px] text-[var(--gg-muted)]">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[2px] text-[var(--gg-meta)]">UWAGI: </span>{s.notes}
                  </p>
                )}
              </div>

              {/* Position */}
              <span className="hidden w-[110px] flex-none sm:block">
                <span className="block font-mono text-[11px] text-[var(--gg-muted)]">PIĘTRO {e.floor}</span>
                <span className="block font-num text-[13px] text-[var(--gg-ink)] tabular-nums">
                  {Math.round(e.x)} · {Math.round(e.y)}
                </span>
              </span>

              {/* Actions */}
              <div className="flex w-[74px] flex-none justify-end gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => act(s.id, 'approve')}
                  title="Zatwierdź"
                  className={ICON_BTN}
                >
                  {busy
                    ? <Loader2 className="h-[22px] w-[22px] animate-spin text-[var(--gg-lime)]" />
                    : <GGIcon group="fun" name="checkmark" size={22} alt="Zatwierdź" />}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (rejectingId === s.id) { setRejectingId(null); setRejectReason('') }
                    else { setRejectingId(s.id); setRejectReason('') }
                  }}
                  title={rejectingId === s.id ? 'Anuluj odrzucenie' : 'Odrzuć'}
                  className={ICON_BTN}
                >
                  <GGIcon group="fun" name="cross" size={22} alt={rejectingId === s.id ? 'Anuluj odrzucenie' : 'Odrzuć'} />
                </button>
              </div>
            </div>

            {/* Rejection reason panel */}
            {rejectingId === s.id && (
              <div className="flex items-center gap-2 border-t-2 border-dashed border-[var(--gg-pink)] bg-[rgb(255_61_154_/_0.08)] px-4 py-3">
                <input
                  autoFocus
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="POWÓD ODRZUCENIA…"
                  maxLength={500}
                  className="flex-1 border-[3px] border-dashed border-[var(--gg-pink)] bg-[var(--gg-paper)] px-3 py-2 font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-ink)] outline-none placeholder:text-[var(--gg-meta)] focus:border-solid"
                />
                <button
                  type="button"
                  disabled={busy || !rejectReason.trim()}
                  onClick={() => act(s.id, 'reject', rejectReason.trim())}
                  className="flex cursor-pointer items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-white shadow-[2px_2px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-px hover:-translate-y-px disabled:opacity-40"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Potwierdź
                </button>
              </div>
            )}

            {/* Inline edit panel */}
            {open && (
              <div className="gg-graph-lite space-y-3 border-t-2 border-dashed border-[var(--gg-rule)] px-4 py-4">
                <span className="gg-meta">EDYTUJ PRZED ZATWIERDZENIEM</span>
                <label className="flex flex-col gap-1.5">
                  <span className="gg-meta">NAZWA LOKACJI</span>
                  <input
                    value={e.name}
                    onChange={(ev) => setEdit(s.id, { name: ev.target.value })}
                    className="w-full border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3 py-2 font-ui text-sm font-bold text-[var(--gg-ink)] outline-none focus:border-solid focus:border-[var(--gg-pink)]"
                  />
                </label>
                <div className="flex flex-col gap-1.5">
                  <span className="gg-meta">POZYCJA NA MAPIE (KLIKNIJ, ABY WYBRAĆ)</span>
                  <LocationPicker
                    value={{ x: e.x, y: e.y, floor: e.floor as Floor }}
                    onChange={(x, y, floor) => setEdit(s.id, { x, y, floor })}
                  />
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
