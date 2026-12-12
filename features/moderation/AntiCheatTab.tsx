'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGEmptyState, GGIcon, ggTabClass } from '@/components/gg'
import { BOT_SIGNAL_LABEL, type BotSignal } from '@/lib/botSignals'

interface Flag {
  id: number
  severity: 'medium' | 'high'
  hits: number
  createdAt: string
  lastSeenAt: string
  signals: BotSignal[]
  user: { id: number; username: string; isBanned: boolean; gamesPlayed: number; createdAt: string; clan: string | null }
}

interface Person { id: number; username: string; isBanned: boolean }

interface Suspect {
  a: Person & { createdAt: string }
  b: Person & { createdAt: string }
  score: number
  sharedDevices: number
  sharedIps: number
  referral: boolean
}

interface LinkRow { id: number; status: 'confirmed' | 'rejected'; note: string; updatedAt: string; a: Person; b: Person }

interface Payload { flags: Flag[]; suspects: Suspect[]; links: LinkRow[] }

const META_LINE = 'font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-meta)]'
const TAPE =
  'inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)]'
const ACT_BTN =
  'inline-flex cursor-pointer items-center gap-1.5 border-2 px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-transform duration-150 hover:-translate-x-px hover:-translate-y-px disabled:opacity-50'
const ACT_SOLID = `${ACT_BTN} border-[var(--gg-edge)] shadow-[2px_2px_0_var(--gg-shadow)]`

const fmt = (iso: string) => new Date(iso).toLocaleString('pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function Who({ p }: { p: Person }) {
  return (
    <Link href={`/profile/${p.username}`} className="font-ui text-[13px] font-bold text-[var(--gg-ink)] no-underline hover:text-[var(--gg-pink)]">
      {p.username}
      {p.isBanned && <span className="ml-1.5 font-mono text-[11px] uppercase text-[var(--gg-pink)]">ban</span>}
    </Link>
  )
}

/**
 * The bot ban, with its cascade spelled out before the button is pressed.
 * Loads the preview from GET /bot-ban so the moderator sees every linked
 * account by name, not a count.
 */
function BotBanPanel({ userId, onDone }: { userId: number; onDone: () => void }) {
  const [preview, setPreview] = useState<{ primary: Person; linked: (Person & { staff: boolean })[] } | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetch(`/api/moderate/users/${userId}/bot-ban`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setPreview)
      .catch(() => {})
  }, [userId])

  async function ban() {
    setBusy(true)
    try {
      const res = await fetch(`/api/moderate/users/${userId}/bot-ban`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reason.trim() }),
      })
      const j = await res.json()
      if (!res.ok) {
        toast.error(j.error)
        return
      }
      toast.success(`Zbanowano: ${j.banned.join(', ')}`)
      onDone()
    } finally {
      setBusy(false)
    }
  }

  if (!preview) return <Loader2 className="h-4 w-4 animate-spin text-[var(--gg-pink)]" />
  const targets = preview.linked.filter((u) => !u.staff)

  return (
    <div className="space-y-2.5 border-[3px] border-dashed border-[var(--gg-pink)] p-3">
      <p className="m-0 font-ui text-[13px] text-[var(--gg-ink)]">
        Zbanuje <b>{preview.primary.username}</b>
        {targets.length > 0 ? (
          <> oraz {targets.length} {targets.length === 1 ? 'potwierdzone powiązane konto' : 'potwierdzonych powiązanych kont'}: <b>{targets.map((u) => u.username).join(', ')}</b></>
        ) : (
          <> (brak potwierdzonych altów)</>
        )}
        . Ich punkty klasowe z tego sezonu znikną.
      </p>
      {preview.linked.some((u) => u.staff) && (
        <p className={META_LINE}>Konta z obsługi w grupie są pomijane.</p>
      )}
      <div className="flex gap-2">
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="CO WYKAZAŁO BOTOWANIE…"
          className="flex-1 border-[3px] border-dashed border-[var(--gg-pink)] bg-[var(--gg-paper)] px-3 py-2 font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-ink)] outline-none placeholder:text-[var(--gg-meta)] focus:border-solid"
        />
        <button onClick={ban} disabled={busy || reason.trim().length < 3} className={`${ACT_SOLID} bg-[var(--gg-pink)] text-white`}>
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Zbanuj wszystkich'}
        </button>
      </div>
    </div>
  )
}

function FlagCard({ flag, onChanged }: { flag: Flag; onChanged: () => void }) {
  const [showBan, setShowBan] = useState(false)
  const [busy, setBusy] = useState(false)

  async function dismiss() {
    setBusy(true)
    try {
      const res = await fetch(`/api/moderate/anticheat/flags/${flag.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dismiss' }),
      })
      if (res.ok) {
        toast.success('Flaga odrzucona. Te same sygnały wrócą najwcześniej za tydzień.')
        onChanged()
      } else {
        toast.error((await res.json()).error)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="gg-surface space-y-3 p-4" style={flag.severity === 'high' ? { borderColor: 'var(--gg-pink)' } : undefined}>
      <div className="flex flex-wrap items-center gap-2.5">
        <span className={`${TAPE} ${flag.severity === 'high' ? 'bg-[var(--gg-pink)] text-white' : 'bg-[var(--gg-yellow)] text-[#141118]'}`}>
          {flag.severity === 'high' ? 'Mocne' : 'Do sprawdzenia'}
        </span>
        <Who p={flag.user} />
        {flag.user.clan && <span className={META_LINE}>klasa {flag.user.clan}</span>}
        <span className="flex-1" />
        <span className={META_LINE}>{flag.hits}× · ostatnio {fmt(flag.lastSeenAt)}</span>
      </div>

      <ul className="m-0 list-none space-y-1.5 p-0">
        {flag.signals.map((s, i) => (
          <li key={i} className="border-l-[3px] pl-2.5" style={{ borderColor: s.severity === 'high' ? 'var(--gg-pink)' : 'var(--gg-yellow)' }}>
            <span className="font-ui text-[13px] font-bold text-[var(--gg-ink)]">{BOT_SIGNAL_LABEL[s.kind] ?? s.kind}</span>
            <span className={`${META_LINE} ml-2`}>{fmt(s.at)}{s.sessionId ? ` · gra #${s.sessionId}` : ''}</span>
            <p className="m-0 font-ui text-[12px] text-[var(--gg-muted)]">{s.detail}</p>
          </li>
        ))}
      </ul>

      <p className={META_LINE}>
        {flag.user.gamesPlayed} gier · konto od {new Date(flag.user.createdAt).toLocaleDateString('pl-PL')}
        {flag.severity === 'high' && ' · punkty klasowe wstrzymane do decyzji'}
      </p>

      {!flag.user.isBanned && (
        <div className="flex flex-wrap gap-2">
          <button onClick={dismiss} disabled={busy} className={`${ACT_SOLID} bg-[var(--gg-yellow)] text-[#141118]`}>
            <GGIcon group="fun" name="cross" size={13} /> Fałszywy alarm
          </button>
          <button onClick={() => setShowBan(!showBan)} aria-expanded={showBan} className={`${ACT_SOLID} bg-[var(--gg-pink)] text-white`}>
            <GGIcon group="ui" name="shield" size={13} /> Ban za botowanie
          </button>
        </div>
      )}
      {showBan && <BotBanPanel userId={flag.user.id} onDone={onChanged} />}
    </div>
  )
}

async function setVerdict(a: number, b: number, status: 'confirmed' | 'rejected' | 'clear') {
  const res = await fetch('/api/moderate/anticheat/links', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userAId: a, userBId: b, status }),
  })
  if (!res.ok) toast.error((await res.json().catch(() => ({}))).error ?? 'Nie udało się zapisać')
  return res.ok
}

export default function AntiCheatTab() {
  const [data, setData] = useState<Payload | null>(null)
  const [view, setView] = useState<'flags' | 'alts' | 'links'>('flags')

  const load = useCallback(() => {
    fetch('/api/moderate/anticheat')
      .then((r) => (r.ok ? r.json() : null))
      .then(setData)
      .catch(() => {})
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (!data) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-7 w-7 animate-spin text-[var(--gg-pink)]" />
      </div>
    )
  }

  return (
    <div className="mt-4 space-y-4">
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setView('flags')} aria-pressed={view === 'flags'} className={ggTabClass(view === 'flags', 'yellow', 'sm')}>
          Boty ({data.flags.length})
        </button>
        <button onClick={() => setView('alts')} aria-pressed={view === 'alts'} className={ggTabClass(view === 'alts', 'yellow', 'sm')}>
          Podejrzane alty ({data.suspects.length})
        </button>
        <button onClick={() => setView('links')} aria-pressed={view === 'links'} className={ggTabClass(view === 'links', 'yellow', 'sm')}>
          Werdykty ({data.links.length})
        </button>
      </div>

      {view === 'flags' && (
        data.flags.length === 0 ? (
          <div className="gg-sketch">
            <GGEmptyState className="py-12" icon={<GGIcon group="emoji" name="robot" size={48} className="opacity-70" />} title="żadnych botów" hint="NIC NIE CZEKA NA DECYZJĘ" />
          </div>
        ) : (
          data.flags.map((f) => <FlagCard key={f.id} flag={f} onChanged={load} />)
        )
      )}

      {view === 'alts' && (
        <>
          <p className="m-0 font-ui text-[13px] leading-relaxed text-[var(--gg-muted)]">
            Pary kont, które grały z tej samej przeglądarki albo z tego samego prywatnego adresu. Szkolna sieć i
            komputery, z których korzysta wiele osób, są pomijane. To tylko podpowiedź: nikt tu nie jest blokowany.
            <b className="text-[var(--gg-ink)]"> „To ten sam gracz”</b> sprawia, że ban za botowanie obejmie oba konta.
          </p>
          {data.suspects.length === 0 ? (
            <div className="gg-sketch">
              <GGEmptyState className="py-12" icon={<GGIcon group="emoji" name="ghost" size={48} className="opacity-70" />} title="brak podejrzeń" hint="NIC DO PRZEJRZENIA" />
            </div>
          ) : (
            data.suspects.map((s) => (
              <div key={`${s.a.id}:${s.b.id}`} className="gg-surface space-y-3 p-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Who p={s.a} />
                  <span className={META_LINE}>i</span>
                  <Who p={s.b} />
                  <span className="flex-1" />
                  <span className={`${TAPE} bg-[var(--gg-purple)] text-white`}>wynik {s.score}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {s.sharedDevices > 0 && <span className={`${TAPE} bg-[var(--gg-pink)] text-white`}>ta sama przeglądarka ×{s.sharedDevices}</span>}
                  {s.sharedIps > 0 && <span className={`${TAPE} bg-[var(--gg-yellow)] text-[#141118]`}>ten sam prywatny adres ×{s.sharedIps}</span>}
                  {s.referral && <span className={`${TAPE} bg-[var(--gg-cyan)] text-[#141118]`}>jeden zaprosił drugiego</span>}
                </div>
                <p className={META_LINE}>
                  konta założone {new Date(s.a.createdAt).toLocaleDateString('pl-PL')} i {new Date(s.b.createdAt).toLocaleDateString('pl-PL')}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={async () => { if (await setVerdict(s.a.id, s.b.id, 'confirmed')) { toast.success('Powiązano konta'); load() } }}
                    className={`${ACT_SOLID} bg-[var(--gg-pink)] text-white`}
                  >
                    To ten sam gracz
                  </button>
                  <button
                    onClick={async () => { if (await setVerdict(s.a.id, s.b.id, 'rejected')) { toast.success('Zapisano: różne osoby'); load() } }}
                    className={`${ACT_SOLID} bg-[var(--gg-lime)] text-[#141118]`}
                  >
                    Różne osoby
                  </button>
                </div>
              </div>
            ))
          )}
        </>
      )}

      {view === 'links' && (
        data.links.length === 0 ? (
          <div className="gg-sketch">
            <GGEmptyState className="py-12" icon={<GGIcon group="ui" name="shield" size={48} className="opacity-70" />} title="brak werdyktów" hint="NIKT JESZCZE NIE OCENIŁ ŻADNEJ PARY" />
          </div>
        ) : (
          data.links.map((l) => (
            <div key={l.id} className="gg-surface flex flex-wrap items-center gap-2.5 p-3.5">
              <span className={`${TAPE} ${l.status === 'confirmed' ? 'bg-[var(--gg-pink)] text-white' : 'bg-[var(--gg-lime)] text-[#141118]'}`}>
                {l.status === 'confirmed' ? 'ten sam gracz' : 'różne osoby'}
              </span>
              <Who p={l.a} />
              <span className={META_LINE}>i</span>
              <Who p={l.b} />
              <span className="flex-1" />
              <span className={META_LINE}>{fmt(l.updatedAt)}</span>
              <button
                onClick={async () => { if (await setVerdict(l.a.id, l.b.id, 'clear')) { toast.success('Cofnięto werdykt'); load() } }}
                className={`${ACT_BTN} border-dashed border-[var(--gg-sketch)] bg-transparent text-[var(--gg-muted)]`}
              >
                Cofnij
              </button>
            </div>
          ))
        )
      )}
    </div>
  )
}
