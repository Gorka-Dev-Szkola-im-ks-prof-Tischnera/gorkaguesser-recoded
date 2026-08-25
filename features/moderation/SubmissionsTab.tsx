'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { toast } from 'sonner'
import { Check, X, Pencil, Loader2, ChevronUp } from 'lucide-react'
import LocationPicker from './LocationPicker'
import type { Floor } from '@/lib/constants'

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
      <Loader2 className="h-7 w-7 animate-spin text-indigo-400" />
    </div>
  )

  if (submissions.length === 0) return (
    <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-12 text-center mt-4">
      <p className="text-4xl mb-3">🎉</p>
      <p className="text-slate-300 font-semibold">Brak oczekujących lokacji</p>
      <p className="text-slate-500 text-sm mt-1">Wszystko sprawdzone!</p>
    </div>
  )

  return (
    <div className="space-y-4 mt-4">
      {submissions.map((s) => {
        const e = getEdit(s)
        const open = editOpen[s.id] ?? false
        const busy = acting[s.id] ?? false
        return (
          <div key={s.id} className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl overflow-hidden">
            <div className="flex gap-4 p-4">
              {/* Thumbnail */}
              <div className="w-24 h-16 rounded-lg overflow-hidden bg-slate-800 shrink-0 relative">
                <Image src={s.panoramaPath} alt={s.name} fill className="object-cover" unoptimized />
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <p className="font-semibold text-slate-200 truncate">{e.name}</p>
                  <button
                    onClick={() => setEditOpen((prev) => ({ ...prev, [s.id]: !open }))}
                    className="text-slate-500 hover:text-indigo-400 transition-colors shrink-0"
                  >
                    {open ? <ChevronUp className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
                  </button>
                </div>
                <p className="text-slate-500 text-xs">Piętro {e.floor} · x:{Math.round(e.x)} y:{Math.round(e.y)}</p>
                <p className="text-slate-600 text-xs">
                  Przesłał: <span className="text-slate-400">{s.uploadedBy?.username ?? 'nieznany'}</span>
                  {' · '}
                  {new Date(s.createdAt).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
                {s.notes && (
                  <p className="text-xs bg-slate-800/60 border-2 border-[var(--gg-edge)] rounded-lg px-2.5 py-1.5 text-slate-400 mt-1">
                    <span className="text-slate-600 font-medium">Uwagi: </span>{s.notes}
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  disabled={busy}
                  onClick={() => act(s.id, 'approve')}
                  className="flex items-center gap-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-400 text-xs font-semibold px-3 py-2 rounded-lg transition-colors disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  Zatwierdź
                </button>
                {rejectingId === s.id ? (
                  <button
                    disabled={busy}
                    onClick={() => { setRejectingId(null); setRejectReason('') }}
                    className="flex items-center gap-1 text-slate-500 hover:text-slate-300 text-xs px-2 py-2 rounded-lg transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    disabled={busy}
                    onClick={() => { setRejectingId(s.id); setRejectReason('') }}
                    className="flex items-center gap-1.5 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-400 text-xs font-semibold px-3 py-2 rounded-lg transition-colors disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    Odrzuć
                  </button>
                )}
              </div>
            </div>

            {/* Rejection reason panel */}
            {rejectingId === s.id && (
              <div className="border-t border-rose-900/40 px-4 py-3 bg-rose-950/20 flex items-center gap-2">
                <input
                  autoFocus
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Powód odrzucenia…"
                  maxLength={500}
                  className="flex-1 bg-slate-800 border border-rose-500/30 rounded-lg px-3 py-1.5 text-sm text-slate-200 placeholder:text-slate-500 outline-none focus:border-rose-500"
                />
                <button
                  disabled={busy || !rejectReason.trim()}
                  onClick={() => act(s.id, 'reject', rejectReason.trim())}
                  className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                  Potwierdź
                </button>
              </div>
            )}

            {/* Inline edit panel */}
            {open && (
              <div className="border-t border-slate-800 px-4 py-4 bg-slate-950/40 space-y-4">
                <p className="text-slate-500 text-xs">Edytuj przed zatwierdzeniem</p>
                <div>
                  <label className="text-slate-500 text-xs block mb-1.5">Nazwa</label>
                  <input
                    value={e.name}
                    onChange={(ev) => setEdit(s.id, { name: ev.target.value })}
                    className="w-full bg-slate-800 border-2 border-[var(--gg-edge)] rounded-lg px-3 py-1.5 text-sm text-slate-200 outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-slate-500 text-xs block mb-1.5">Pozycja na mapie (kliknij aby wybrać)</label>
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
