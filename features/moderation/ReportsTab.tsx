'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import Link from 'next/link'
import { AlertTriangle, ShieldX, CheckCircle2, XCircle, Loader2, ImageOff } from 'lucide-react'

interface ReportData {
  id: number
  reason: string
  details: string | null
  status: string
  createdAt: string
  reporter: { id: number; username: string; goodReports: number; badReports: number }
  reported: { id: number; username: string; warnCount: number; isBanned: boolean }
  reviewedBy?: { username: string } | null
}

const REASON_LABELS: Record<string, string> = {
  spam: 'Spam',
  offensive_username: 'Obraźliwa nazwa',
  cheating: 'Oszustwo',
  harassment: 'Nękanie',
  other: 'Inne',
}

const REASON_COLORS: Record<string, string> = {
  spam: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  offensive_username: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
  cheating: 'bg-violet-500/20 text-violet-300 border-violet-500/30',
  harassment: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
  other: 'bg-slate-700 text-slate-400 border-slate-600',
}

function ActionRow({ report, onUpdate }: { report: ReportData; onUpdate: (id: number, patch: Partial<ReportData>) => void }) {
  const [acting, setActing] = useState<string | null>(null)
  const [warnInput, setWarnInput] = useState('')
  const [banInput, setBanInput] = useState('')
  const [showWarn, setShowWarn] = useState(false)
  const [showBan, setShowBan] = useState(false)
  const [removingAvatar, setRemovingAvatar] = useState(false)
  const [removingBanner, setRemovingBanner] = useState(false)

  async function removeContent(type: 'avatar' | 'banner') {
    const setter = type === 'avatar' ? setRemovingAvatar : setRemovingBanner
    setter(true)
    try {
      const res = await fetch(`/api/moderate/users/${report.reported.id}/remove-${type}`, { method: 'POST' })
      const j = await res.json()
      if (res.ok) {
        toast.success(`${type === 'avatar' ? 'Avatar' : 'Baner'} usunięty`)
      } else {
        toast.error(j.error)
      }
    } finally {
      setter(false)
    }
  }

  async function resolve(action: 'valid' | 'false') {
    setActing(action)
    try {
      const res = await fetch(`/api/reports/${report.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      if (res.ok) {
        onUpdate(report.id, { status: action })
        toast.success(action === 'valid' ? 'Zgłoszenie zaakceptowane' : 'Zgłoszenie oznaczone jako fałszywe')
      } else {
        const j = await res.json(); toast.error(j.error)
      }
    } finally { setActing(null) }
  }

  async function warn() {
    if (!warnInput.trim()) return
    setActing('warn')
    try {
      const res = await fetch(`/api/moderate/users/${report.reported.id}/warn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: warnInput.trim() }),
      })
      const j = await res.json()
      if (res.ok) {
        onUpdate(report.id, { reported: { ...report.reported, warnCount: j.warnCount, isBanned: j.isBanned } })
        toast.success(`Ostrzeżenie wysłane (${j.warnCount}/3)${j.isBanned ? ' — użytkownik zbanowany!' : ''}`)
        setShowWarn(false); setWarnInput('')
      } else { toast.error(j.error) }
    } finally { setActing(null) }
  }

  async function ban() {
    if (!banInput.trim()) return
    setActing('ban')
    try {
      const res = await fetch(`/api/moderate/users/${report.reported.id}/ban`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: banInput.trim() }),
      })
      const j = await res.json()
      if (res.ok) {
        onUpdate(report.id, { reported: { ...report.reported, isBanned: true } })
        toast.success('Użytkownik zbanowany')
        setShowBan(false); setBanInput('')
      } else { toast.error(j.error) }
    } finally { setActing(null) }
  }

  const isPending = report.status === 'pending'

  return (
    <div className="mt-3 space-y-2">
      {/* Status badge — shown once resolved */}
      {!isPending && (
        <div className="flex items-center gap-2">
          {report.status === 'valid' ? (
            <span className="flex items-center gap-1 text-xs text-emerald-400 font-medium">
              <CheckCircle2 className="h-3.5 w-3.5" /> Ważne zgłoszenie
            </span>
          ) : (
            <span className="flex items-center gap-1 text-xs text-amber-400 font-medium">
              <XCircle className="h-3.5 w-3.5" /> Fałszywe zgłoszenie
            </span>
          )}
          {report.reviewedBy && <span className="text-slate-600 text-xs">· {report.reviewedBy.username}</span>}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {/* Resolve buttons — only while pending */}
        {isPending && (
          <>
            <button
              onClick={() => resolve('false')}
              disabled={!!acting}
              className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-amber-500/30 text-amber-400 hover:bg-amber-500/10 transition-colors disabled:opacity-50"
            >
              {acting === 'false' ? <Loader2 className="h-3 w-3 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
              Fałszywe
            </button>
            <button
              onClick={() => resolve('valid')}
              disabled={!!acting}
              className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 transition-colors disabled:opacity-50"
            >
              {acting === 'valid' ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              Ważne
            </button>
          </>
        )}
        {!report.reported.isBanned && (
          <>
            <button
              onClick={() => { setShowWarn(!showWarn); setShowBan(false) }}
              className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 transition-colors"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Ostrzeżenie
            </button>
            <button
              onClick={() => { setShowBan(!showBan); setShowWarn(false) }}
              className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 transition-colors"
            >
              <ShieldX className="h-3.5 w-3.5" />
              Ban
            </button>
          </>
        )}
        <button
          onClick={() => removeContent('avatar')}
          disabled={removingAvatar}
          title="Usuń avatar"
          className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 transition-colors disabled:opacity-50"
        >
          {removingAvatar ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageOff className="h-3.5 w-3.5" />}
          Avatar
        </button>
        <button
          onClick={() => removeContent('banner')}
          disabled={removingBanner}
          title="Usuń baner"
          className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10 transition-colors disabled:opacity-50"
        >
          {removingBanner ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageOff className="h-3.5 w-3.5" />}
          Baner
        </button>
      </div>

      {showWarn && (
        <div className="flex gap-2">
          <input
            value={warnInput}
            onChange={(e) => setWarnInput(e.target.value)}
            placeholder="Powód ostrzeżenia..."
            className="flex-1 bg-slate-800 border border-amber-500/30 rounded-lg px-3 py-1.5 text-sm text-slate-200 outline-none focus:border-amber-500"
          />
          <button
            onClick={warn}
            disabled={!!acting || !warnInput.trim()}
            className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-semibold rounded-lg transition-colors disabled:opacity-50"
          >
            {acting === 'warn' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Wyślij'}
          </button>
        </div>
      )}

      {showBan && (
        <div className="flex gap-2">
          <input
            value={banInput}
            onChange={(e) => setBanInput(e.target.value)}
            placeholder="Powód bana..."
            className="flex-1 bg-slate-800 border border-rose-500/30 rounded-lg px-3 py-1.5 text-sm text-slate-200 outline-none focus:border-rose-500"
          />
          <button
            onClick={ban}
            disabled={!!acting || !banInput.trim()}
            className="px-3 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-semibold rounded-lg transition-colors disabled:opacity-50"
          >
            {acting === 'ban' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Zbanuj'}
          </button>
        </div>
      )}
    </div>
  )
}

export default function ReportsTab() {
  const [reports, setReports] = useState<ReportData[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'pending' | 'all'>('pending')

  useEffect(() => {
    fetch('/api/reports')
      .then((r) => r.json())
      .then(setReports)
      .finally(() => setLoading(false))
  }, [])

  function updateReport(id: number, patch: Partial<ReportData>) {
    setReports((prev) => prev.map((r) => r.id === id ? { ...r, ...patch } : r))
  }

  const filtered = filter === 'pending' ? reports.filter((r) => r.status === 'pending') : reports

  if (loading) return (
    <div className="flex justify-center py-16">
      <Loader2 className="h-7 w-7 animate-spin text-indigo-400" />
    </div>
  )

  return (
    <div className="mt-4 space-y-4">
      {/* Filter toggle */}
      <div className="flex gap-2">
        {(['pending', 'all'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${filter === f ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-200'}`}
          >
            {f === 'pending' ? `Oczekujące (${reports.filter(r => r.status === 'pending').length})` : `Wszystkie (${reports.length})`}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-12 text-center">
          <p className="text-3xl mb-3">🛡️</p>
          <p className="text-slate-300 font-semibold">Brak zgłoszeń</p>
        </div>
      ) : (
        filtered.map((r) => (
          <div key={r.id} className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-4 space-y-3">
            {/* Header row */}
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${REASON_COLORS[r.reason] ?? REASON_COLORS.other}`}>
                    {REASON_LABELS[r.reason] ?? r.reason}
                  </span>
                  <span className="text-xs text-slate-500">
                    {new Date(r.createdAt).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </div>
              </div>
            </div>

            {/* Reporter & Reported */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-800/60 rounded-lg p-2.5 space-y-0.5">
                <p className="text-slate-500 font-medium uppercase tracking-wide" style={{ fontSize: '10px' }}>Zgłaszający</p>
                <Link href={`/profile/${r.reporter.username}`} className="text-slate-200 font-semibold hover:text-indigo-300 transition-colors">{r.reporter.username}</Link>
                <p className="text-slate-500">
                  <span className="text-emerald-400">{r.reporter.goodReports} trafnych</span>
                  {' · '}
                  <span className="text-rose-400">{r.reporter.badReports} fałszywych</span>
                </p>
              </div>
              <div className="bg-slate-800/60 rounded-lg p-2.5 space-y-0.5">
                <p className="text-slate-500 font-medium uppercase tracking-wide" style={{ fontSize: '10px' }}>Zgłoszony</p>
                <Link href={`/profile/${r.reported.username}`} className="text-slate-200 font-semibold hover:text-indigo-300 transition-colors">{r.reported.username}</Link>
                <div className="flex items-center gap-2 flex-wrap">
                  {r.reported.isBanned ? (
                    <span className="text-rose-400 font-semibold">ZBANOWANY</span>
                  ) : (
                    <span className="text-slate-500">
                      {r.reported.warnCount > 0
                        ? <span className="text-amber-400">⚠️ {r.reported.warnCount}/3 ostrzeżeń</span>
                        : 'Brak ostrzeżeń'
                      }
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Details */}
            {r.details && (
              <p className="text-sm text-slate-400 bg-slate-800/40 rounded-lg px-3 py-2">{r.details}</p>
            )}

            <ActionRow report={r} onUpdate={updateReport} />
          </div>
        ))
      )}
    </div>
  )
}
