'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { GGIcon, GGEmptyState, ggTabClass } from '@/components/gg'
import { CHAT_MUTE_OPTIONS, formatMuteUntil } from '@/lib/chatMute'

interface ReportData {
  id: number
  reason: string
  details: string | null
  status: string
  createdAt: string
  reporter: { id: number; username: string; goodReports: number; badReports: number }
  reported: { id: number; username: string; warnCount: number; isBanned: boolean; mutedUntil?: string | null }
  reviewedBy?: { username: string } | null
}

const REASON_LABELS: Record<string, string> = {
  spam: 'Spam',
  offensive_username: 'Obraźliwa nazwa',
  cheating: 'Oszustwo',
  harassment: 'Nękanie',
  chat: 'Czat',
  other: 'Inne',
}

/** Mono micro-caption that must keep its own casing (nicks, timestamps). */
const META_LINE = 'font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-meta)]'

/** The design's status tape: a hard colour block, black edge, offset shadow. */
const TAPE =
  'inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)]'

const REASON_TAPE: Record<string, string> = {
  spam: 'bg-[var(--gg-yellow)] text-[#141118]',
  offensive_username: 'bg-[var(--gg-pink)] text-white',
  cheating: 'bg-[var(--gg-purple)] text-white',
  harassment: 'bg-[var(--gg-pink)] text-white',
  chat: 'bg-[var(--gg-cyan)] text-[#141118]',
  other: 'bg-[var(--gg-track)] text-[var(--gg-ink)]',
}

/** The design's row action buttons — hard tape blocks in the accent colours. */
const ACT_BTN =
  'inline-flex cursor-pointer items-center gap-1.5 border-2 px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-transform duration-150 hover:-translate-x-px hover:-translate-y-px disabled:opacity-50'
/** Solid tape action; pair with a background + ink class. */
const ACT_SOLID = `${ACT_BTN} border-[var(--gg-edge)] shadow-[2px_2px_0_var(--gg-shadow)]`
/** Dashed pink action for the destructive content wipes. */
const ACT_GHOST = `${ACT_BTN} border-dashed border-[var(--gg-pink)] bg-transparent text-[var(--gg-pink)]`

function ActionRow({ report, onUpdate }: { report: ReportData; onUpdate: (id: number, patch: Partial<ReportData>) => void }) {
  const [acting, setActing] = useState<string | null>(null)
  const [warnInput, setWarnInput] = useState('')
  const [banInput, setBanInput] = useState('')
  const [showWarn, setShowWarn] = useState(false)
  const [showBan, setShowBan] = useState(false)
  const [showMute, setShowMute] = useState(false)
  const [muteInput, setMuteInput] = useState('')
  const [muteMinutes, setMuteMinutes] = useState<number>(CHAT_MUTE_OPTIONS[1].minutes)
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
        toast.success(`Ostrzeżenie wysłane (${j.warnCount}/3)${j.isBanned ? ' · użytkownik zbanowany!' : ''}`)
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

  /** Chat mute (User.mutedUntil); `minutes: 0` lifts it. */
  async function mute(minutes: number) {
    if (minutes > 0 && !muteInput.trim()) return
    setActing('mute')
    try {
      const res = await fetch(`/api/moderate/users/${report.reported.id}/mute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(minutes > 0 ? { minutes, reason: muteInput.trim() } : { minutes: 0 }),
      })
      const j = await res.json()
      if (res.ok) {
        onUpdate(report.id, { reported: { ...report.reported, mutedUntil: j.mutedUntil } })
        toast.success(j.mutedUntil ? `Czat zablokowany do ${formatMuteUntil(j.mutedUntil)}` : 'Blokada czatu zdjęta')
        setShowMute(false); setMuteInput('')
      } else { toast.error(j.error) }
    } finally { setActing(null) }
  }

  const isPending = report.status === 'pending'
  // The API sends only a mute that is still running.
  const mutedUntil = report.reported.mutedUntil ?? null

  return (
    <div className="mt-3 space-y-2.5">
      {/* Status tape — shown once resolved */}
      {!isPending && (
        <div className="flex flex-wrap items-center gap-2">
          {report.status === 'valid' ? (
            <span className={`${TAPE} bg-[var(--gg-lime)] text-[#141118]`}>
              <GGIcon group="fun" name="checkmark" size={12} /> Ważne zgłoszenie
            </span>
          ) : (
            <span className={`${TAPE} bg-[var(--gg-yellow)] text-[#141118]`}>
              <GGIcon group="fun" name="cross" size={12} /> Fałszywe zgłoszenie
            </span>
          )}
          {report.reviewedBy && <span className={META_LINE}>· {report.reviewedBy.username}</span>}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {/* Resolve buttons — only while pending */}
        {isPending && (
          <>
            <button
              onClick={() => resolve('false')}
              disabled={!!acting}
              className={`${ACT_SOLID} bg-[var(--gg-yellow)] text-[#141118]`}
            >
              {acting === 'false' ? <Loader2 className="h-3 w-3 animate-spin" /> : <GGIcon group="fun" name="cross" size={13} />}
              Fałszywe
            </button>
            <button
              onClick={() => resolve('valid')}
              disabled={!!acting}
              className={`${ACT_SOLID} bg-[var(--gg-lime)] text-[#141118]`}
            >
              {acting === 'valid' ? <Loader2 className="h-3 w-3 animate-spin" /> : <GGIcon group="fun" name="checkmark" size={13} />}
              Ważne
            </button>
          </>
        )}
        {!report.reported.isBanned && (
          <>
            <button
              onClick={() => { setShowWarn(!showWarn); setShowBan(false); setShowMute(false) }}
              aria-expanded={showWarn}
              className={`${ACT_SOLID} bg-[var(--gg-orange)] text-[#141118]`}
            >
              <GGIcon group="hexbtn" name="alert-rb" size={13} />
              Ostrzeżenie
            </button>
            <button
              onClick={() => { setShowMute(!showMute); setShowWarn(false); setShowBan(false) }}
              aria-expanded={showMute}
              className={`${ACT_SOLID} bg-[var(--gg-cyan)] text-[#141118]`}
            >
              <GGIcon group="ui" name="bubble-dots" size={13} />
              {mutedUntil ? 'Czat: blokada' : 'Wycisz czat'}
            </button>
            <button
              onClick={() => { setShowBan(!showBan); setShowWarn(false); setShowMute(false) }}
              aria-expanded={showBan}
              className={`${ACT_SOLID} bg-[var(--gg-pink)] text-white`}
            >
              <GGIcon group="ui" name="shield" size={13} />
              Ban
            </button>
          </>
        )}
        <button
          onClick={() => removeContent('avatar')}
          disabled={removingAvatar}
          title="Usuń avatar"
          className={`${ACT_GHOST}`}
        >
          {removingAvatar ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GGIcon group="object" name="scissors" size={13} />}
          Avatar
        </button>
        <button
          onClick={() => removeContent('banner')}
          disabled={removingBanner}
          title="Usuń baner"
          className={`${ACT_GHOST}`}
        >
          {removingBanner ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <GGIcon group="object" name="scissors" size={13} />}
          Baner
        </button>
      </div>

      {showWarn && (
        <div className="flex gap-2">
          <input
            value={warnInput}
            onChange={(e) => setWarnInput(e.target.value)}
            placeholder="POWÓD OSTRZEŻENIA…"
            className="flex-1 border-[3px] border-dashed border-[var(--gg-orange)] bg-[var(--gg-paper)] px-3 py-2 font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-ink)] outline-none placeholder:text-[var(--gg-meta)] focus:border-solid"
          />
          <button
            onClick={warn}
            disabled={!!acting || !warnInput.trim()}
            className={`${ACT_SOLID} bg-[var(--gg-orange)] text-[#141118]`}
          >
            {acting === 'warn' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Wyślij'}
          </button>
        </div>
      )}

      {showMute && (
        <div className="space-y-2">
          {mutedUntil && (
            <p className={META_LINE}>
              Blokada czatu do {formatMuteUntil(mutedUntil)}.{' '}
              <button
                type="button"
                onClick={() => mute(0)}
                disabled={!!acting}
                className="inline-flex min-h-11 cursor-pointer items-center font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-link)] underline underline-offset-2 disabled:opacity-50"
              >
                Zdejmij blokadę
              </button>
            </p>
          )}
          <div role="radiogroup" aria-label="Na jak długo" className="flex flex-wrap gap-2">
            {CHAT_MUTE_OPTIONS.map((o) => (
              <button
                key={o.minutes}
                type="button"
                role="radio"
                aria-checked={muteMinutes === o.minutes}
                onClick={() => setMuteMinutes(o.minutes)}
                className={`${ACT_BTN} border-[var(--gg-edge)] ${muteMinutes === o.minutes ? 'bg-[var(--gg-cyan)] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]' : 'border-dashed bg-transparent text-[var(--gg-ink)]'}`}
              >
                {o.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={muteInput}
              onChange={(e) => setMuteInput(e.target.value)}
              placeholder="POWÓD BLOKADY CZATU…"
              aria-label="Powód blokady czatu"
              className="min-w-0 flex-1 border-[3px] border-dashed border-[var(--gg-cyan)] bg-[var(--gg-paper)] px-3 py-2 font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-ink)] outline-none placeholder:text-[var(--gg-meta)] focus:border-solid"
            />
            <button
              onClick={() => mute(muteMinutes)}
              disabled={!!acting || !muteInput.trim()}
              className={`${ACT_SOLID} bg-[var(--gg-cyan)] text-[#141118]`}
            >
              {acting === 'mute' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Wycisz'}
            </button>
          </div>
        </div>
      )}

      {showBan && (
        <div className="flex gap-2">
          <input
            value={banInput}
            onChange={(e) => setBanInput(e.target.value)}
            placeholder="POWÓD BANA…"
            className="flex-1 border-[3px] border-dashed border-[var(--gg-pink)] bg-[var(--gg-paper)] px-3 py-2 font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-ink)] outline-none placeholder:text-[var(--gg-meta)] focus:border-solid"
          />
          <button
            onClick={ban}
            disabled={!!acting || !banInput.trim()}
            className={`${ACT_SOLID} bg-[var(--gg-pink)] text-white`}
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
      <Loader2 className="h-7 w-7 animate-spin text-[var(--gg-pink)]" />
    </div>
  )

  return (
    <div className="mt-4 space-y-4">
      {/* Filter toggle */}
      <div className="flex flex-wrap gap-2">
        {(['pending', 'all'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={ggTabClass(filter === f, 'yellow', 'sm')}
          >
            {f === 'pending' ? `Oczekujące (${reports.filter(r => r.status === 'pending').length})` : `Wszystkie (${reports.length})`}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="gg-sketch">
          <GGEmptyState
            className="py-12"
            icon={<GGIcon group="ui" name="shield" size={48} className="opacity-70" />}
            title="czysto!"
            hint="ZERO OTWARTYCH ZGŁOSZEŃ"
          />
        </div>
      ) : (
        filtered.map((r) => (
          <div
            key={r.id}
            className="gg-surface space-y-3 p-4"
            style={r.status === 'pending' ? { borderColor: 'var(--gg-pink)' } : undefined}
          >
            {/* Header row */}
            <div className="flex flex-wrap items-center gap-2.5">
              <span className={`${TAPE} ${REASON_TAPE[r.reason] ?? REASON_TAPE.other}`}>
                {REASON_LABELS[r.reason] ?? r.reason}
              </span>
              <span className="flex-1" />
              <span className="gg-meta">
                {new Date(r.createdAt).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' })}
              </span>
            </div>

            {/* Reporter & Reported */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="gg-graph-lite space-y-0.5 border-2 border-dashed border-[var(--gg-sketch)] p-2.5">
                <span className="gg-meta">ZGŁASZA</span>
                <Link href={`/profile/${r.reporter.username}`} className="block font-ui text-[13px] font-bold text-[var(--gg-ink)] no-underline hover:text-[var(--gg-pink)]">{r.reporter.username}</Link>
                <p className="font-mono text-[11px]">
                  <span className="text-[var(--gg-lime)]">{r.reporter.goodReports} trafnych</span>
                  <span className="text-[var(--gg-meta)]"> · </span>
                  <span className="text-[var(--gg-pink)]">{r.reporter.badReports} fałszywych</span>
                </p>
              </div>
              <div className="gg-graph-lite space-y-0.5 border-2 border-dashed border-[var(--gg-sketch)] p-2.5">
                <span className="gg-meta">ZGŁOSZONY</span>
                <Link href={`/profile/${r.reported.username}`} className="block font-ui text-[13px] font-bold text-[var(--gg-ink)] no-underline hover:text-[var(--gg-pink)]">{r.reported.username}</Link>
                {r.reported.isBanned ? (
                  <span className={`${TAPE} bg-[var(--gg-pink)] text-white`}>Zbanowany</span>
                ) : r.reported.warnCount > 0 ? (
                  <span className={`${TAPE} bg-[var(--gg-orange)] text-[#141118]`}>{r.reported.warnCount}/3 ostrzeżeń</span>
                ) : (
                  <span className="gg-meta">BRAK OSTRZEŻEŃ</span>
                )}
              </div>
            </div>

            {/* Details */}
            {r.details && (
              <p className="border-l-[3px] border-[var(--gg-yellow)] bg-[var(--gg-paper)] px-3 py-2 font-ui text-[13px] leading-[1.5] text-[var(--gg-muted)]">
                „{r.details}”
              </p>
            )}

            <ActionRow report={r} onUpdate={updateReport} />
          </div>
        ))
      )}
    </div>
  )
}
