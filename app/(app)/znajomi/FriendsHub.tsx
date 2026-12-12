'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ggArt } from '@/lib/ggAssets'
import { GGEmptyState, GGIcon, GGMeta, ggTabClass } from '@/components/gg'
import { usePresence, useRealtimeStore } from '@/components/realtime'
import { useVersusSession } from '@/features/versus/versusSocket'
import type {
  FriendEntry,
  FriendsPayload,
  SearchEntry,
  SuggestionEntry,
} from '@/lib/friendsShape'
import type { VisibleStatus } from '@/lib/socket/realtimeContract'
import { FriendRow, PersonRow, RequestRow } from './rows'
import { InvitePanel } from './InvitePanel'
import { FRIEND_TABS, type FriendTab } from './tabs'
import './znajomi.css'


const TAB_LABEL: Record<FriendTab, string> = {
  znajomi: 'Znajomi',
  zaproszenia: 'Zaproszenia',
  szukaj: 'Szukaj',
  sugestie: 'Sugestie',
  zapros: 'Zaproś',
}
const TAB_TONE = { znajomi: 'lime', zaproszenia: 'pink', szukaj: 'cyan', sugestie: 'yellow', zapros: 'purple' } as const

const STATUS_RANK: Record<VisibleStatus, number> = { game: 0, lobby: 1, online: 2, offline: 3 }

/** A dashed rule with a label, between sections of one tab. */
function Section({ title, count, tone }: { title: string; count?: number; tone: string }) {
  // The paper tape follows the theme (dark paper at night), so its text takes
  // the theme ink; the bright tapes keep the fixed dark ink.
  const ink = tone === 'var(--gg-paper)' ? 'var(--gg-ink)' : '#141118'
  return (
    <div className="mb-3 mt-6 flex items-center gap-3 first:mt-0">
      <span
        className="inline-block -rotate-1 border-2 border-[var(--gg-edge)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[2px] shadow-[2px_2px_0_var(--gg-shadow)]"
        style={{ background: tone, color: ink }}
      >
        {title}{count !== undefined ? ` · ${count}` : ''}
      </span>
      <span aria-hidden className="h-0 flex-1 border-t-[3px] border-dashed border-[var(--gg-rule)]" />
    </div>
  )
}

function Loading() {
  return (
    <div className="flex justify-center py-12" role="status" aria-label="Wczytuję">
      <Loader2 className="h-7 w-7 animate-spin text-[var(--gg-meta)]" aria-hidden />
    </div>
  )
}

const LIST = 'm-0 flex list-none flex-col gap-3 p-0'

/* ── Szukaj ──────────────────────────────────────────────────────────────── */

function SearchPanel({ onChanged }: { onChanged: () => void }) {
  const [q, setQ] = useState('')
  const [klasa, setKlasa] = useState<string | null>(null)
  const [classes, setClasses] = useState<string[]>([])
  const [results, setResults] = useState<SearchEntry[] | null>(null)
  const [loading, setLoading] = useState(false)
  const seq = useRef(0)

  useEffect(() => {
    fetch('/api/friends/search?classes=1')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { classes?: string[] } | null) => { if (d?.classes) setClasses(d.classes) })
      .catch(() => null)
  }, [])

  useEffect(() => {
    const query = q.trim()
    if (query.length < 2 && !klasa) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clearing the list when the query empties
      setResults(null)
      return
    }
    const my = ++seq.current
    setLoading(true)
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams()
      if (query.length >= 2) params.set('q', query)
      if (klasa) params.set('klasa', klasa)
      fetch(`/api/friends/search?${params}`)
        .then((r) => (r.ok ? r.json() : { results: [] }))
        .then((d: { results?: SearchEntry[] }) => { if (my === seq.current) setResults(d.results ?? []) })
        .catch(() => { if (my === seq.current) setResults([]) })
        .finally(() => { if (my === seq.current) setLoading(false) })
    }, 280)
    return () => window.clearTimeout(timer)
  }, [q, klasa])

  return (
    <div>
      <label className="relative block">
        <span className="sr-only">Szukaj po nicku</span>
        <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
          <GGIcon group="nature" name="compass" size={20} />
        </span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Nick albo nazwa gracza"
          autoComplete="off"
          enterKeyHint="search"
          maxLength={80}
          className="gg-field min-h-12 w-full pl-11 font-ui text-[15px]"
        />
      </label>
      {classes.length > 0 && (
        <div className="mt-3">
          <GGMeta className="mb-2">Klasa</GGMeta>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2" role="group" aria-label="Filtr klasy">
            <button
              type="button"
              aria-pressed={klasa === null}
              onClick={() => setKlasa(null)}
              className={cn(ggTabClass(klasa === null, 'cyan', 'sm'), 'min-h-11 text-[11px]')}
            >
              Wszystkie
            </button>
            {classes.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={klasa === c}
                onClick={() => setKlasa(klasa === c ? null : c)}
                className={cn(ggTabClass(klasa === c, 'cyan', 'sm'), 'min-h-11 text-[11px]')}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4" aria-live="polite">
        {results === null ? (
          <GGEmptyState
            icon={<GGIcon group="emoji" name="pointing-hand" size={44} />}
            title="wpisz nick albo wybierz klasę"
            hint="Min. 2 znaki"
          />
        ) : loading && results.length === 0 ? (
          <Loading />
        ) : results.length === 0 ? (
          <GGEmptyState icon={<GGIcon group="emoji" name="ghost" size={44} />} title="nikogo takiego" hint="Sprawdź pisownię albo zmień klasę" />
        ) : (
          <ul className={cn(LIST, loading && 'opacity-60')}>
            {results.map((p, i) => (
              <PersonRow key={p.id} person={p} relation={p.relation} index={i} onChanged={onChanged} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

/* ── Sugestie ────────────────────────────────────────────────────────────── */

function SuggestionsPanel({ onChanged, onInvite }: { onChanged: () => void; onInvite: () => void }) {
  const [list, setList] = useState<SuggestionEntry[] | null>(null)
  const [hidden, setHidden] = useState<Set<number>>(() => new Set())

  useEffect(() => {
    fetch('/api/friends/suggestions')
      .then((r) => (r.ok ? r.json() : { suggestions: [] }))
      .then((d: { suggestions?: SuggestionEntry[] }) => setList(d.suggestions ?? []))
      .catch(() => setList([]))
  }, [])

  if (list === null) return <Loading />
  const shown = list.filter((p) => !hidden.has(p.id))
  if (shown.length === 0) {
    return (
      <GGEmptyState
        icon={<GGIcon group="emoji" name="ufo" size={44} />}
        title="na razie brak podpowiedzi"
        hint="Zagraj versus albo dołącz do klasy, a tu pojawią się ludzie"
        action={
          <button type="button" onClick={onInvite} className={cn(ggTabClass(true, 'purple', 'sm'), 'min-h-11 text-[11px]')}>
            Zaproś kogoś
          </button>
        }
      />
    )
  }
  return (
    <ul className={LIST}>
      {shown.map((p, i) => (
        <PersonRow
          key={p.id}
          person={p}
          relation="none"
          reasons={p.reasons}
          index={i}
          onChanged={onChanged}
          onDismiss={() => setHidden((h) => new Set(h).add(p.id))}
        />
      ))}
    </ul>
  )
}

/* ── The page ────────────────────────────────────────────────────────────── */

export default function FriendsHub({ initialTab }: { initialTab: FriendTab }) {
  const [tab, setTab] = useState<FriendTab>(initialTab)
  const [data, setData] = useState<FriendsPayload | null>(null)
  const [error, setError] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/friends')
      if (!res.ok) throw new Error(String(res.status))
      setData(await res.json())
      setError(false)
    } catch {
      setError(true)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fire-on-mount fetch, same shape as features/profile/FriendsPanel.tsx
    load()
  }, [load])

  const choose = (next: FriendTab) => {
    setTab(next)
    // Deep link: /znajomi?tab=zaproszenia. Replace, not push: tabs are not pages.
    const url = new URL(window.location.href)
    if (next === 'znajomi') url.searchParams.delete('tab')
    else url.searchParams.set('tab', next)
    window.history.replaceState(window.history.state, '', url)
  }

  // Live statuses once the realtime socket is up; the server's snapshot until then.
  const connected = useRealtimeStore((s) => s.connected)
  const friendIds = useMemo(() => (data?.friends ?? []).map((f) => f.id), [data])
  const live = usePresence(friendIds)
  const myRoom = useVersusSession((s) => (s.inRoom ? s.roomCode : null))

  const friends = useMemo(() => {
    const view = (f: FriendEntry) => {
      const p = connected ? live.get(f.id) : undefined
      return { friend: f, status: p?.status ?? f.status, room: p ? p.room ?? null : f.room }
    }
    return (data?.friends ?? [])
      .map(view)
      .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status])
  }, [data, live, connected])
  const online = friends.filter((f) => f.status !== 'offline')
  const offline = friends.filter((f) => f.status === 'offline')
  const incoming = data?.incoming ?? []
  const outgoing = data?.outgoing ?? []
  const blocked = data?.blocked ?? []

  const badge = (t: FriendTab) =>
    t === 'znajomi' && data ? String(data.friends.length)
    : t === 'zaproszenia' && incoming.length > 0 ? String(incoming.length)
    : null

  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col px-4 pb-24 pt-6">
      {/* ── Banner ─────────────────────────────────────────────────────── */}
      <div className="relative overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[#140B20] px-5 py-5 shadow-[0_0_0_3px_var(--gg-halo),6px_7px_0_var(--gg-shadow)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ggArt('blobLaughingSm')}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none absolute -right-2 -top-1 w-[92px] rotate-[8deg] select-none opacity-95 sm:w-[120px]"
        />
        <span className="inline-block -rotate-2 border-2 border-[#141118] bg-[var(--gg-lime)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[#141118]">
          {data ? `${online.length} online · ${data.friends.length} w ekipie` : 'Twoja ekipa'}
        </span>
        <h1
          className="m-0 mt-2 font-display text-[clamp(2rem,8vw,2.8rem)] uppercase leading-none tracking-[1px] text-white"
          style={{ textShadow: '3px 3px 0 var(--gg-pink)' }}
        >
          Znajomi
        </h1>
        <p className="m-0 mt-2 max-w-[440px] pr-16 font-ui text-[14px] leading-snug text-[#F1E7FF]">
          Zobacz, kto gra, rzuć wyzwanie, zaproś do pokoju albo ściągnij klasę na Górkę.
        </p>
      </div>

      {/* ── Tabs ───────────────────────────────────────────────────────── */}
      <div className="-mx-4 mt-5 overflow-x-auto px-4 pb-3" role="tablist" aria-label="Znajomi">
        <div className="flex w-max gap-2">
          {FRIEND_TABS.map((t) => {
            const b = badge(t)
            return (
              <button
                key={t}
                id={`fr-tab-${t}`}
                type="button"
                role="tab"
                aria-selected={tab === t}
                aria-controls={`fr-panel-${t}`}
                onClick={() => choose(t)}
                className={cn(ggTabClass(tab === t, TAB_TONE[t], 'sm'), 'min-h-11 text-[11px]')}
              >
                {TAB_LABEL[t]}
                {b && (
                  <span
                    key={t === 'zaproszenia' ? b : undefined}
                    className={cn(
                      'inline-flex min-w-5 items-center justify-center border-2 border-[var(--gg-edge)] px-1 font-num text-[12px] leading-none',
                      t === 'zaproszenia' ? 'gg-fr-ping bg-[var(--gg-pink)] text-white' : 'bg-[var(--gg-card)] text-[var(--gg-ink)]',
                    )}
                  >
                    {b}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      <section id={`fr-panel-${tab}`} role="tabpanel" aria-labelledby={`fr-tab-${tab}`} className="mt-2">
        {(tab === 'znajomi' || tab === 'zaproszenia') && error && !data && (
          <GGEmptyState
            icon={<GGIcon group="ui" name="bubble-alert" size={44} />}
            title="nie udało się wczytać"
            action={<button type="button" onClick={load} className={cn(ggTabClass(true, 'yellow', 'sm'), 'min-h-11 text-[11px]')}>Spróbuj jeszcze raz</button>}
          />
        )}

        {tab === 'znajomi' && !error && (
          !data ? <Loading /> : data.friends.length === 0 ? (
            <GGEmptyState
              icon={<GGIcon group="emoji" name="fist-bump" size={48} />}
              title="jeszcze nikogo w ekipie"
              hint="Znajdź kogoś z klasy albo wyślij link"
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <button type="button" onClick={() => choose('sugestie')} className={cn(ggTabClass(true, 'yellow', 'sm'), 'min-h-11 text-[11px]')}>Sugestie</button>
                  <button type="button" onClick={() => choose('zapros')} className={cn(ggTabClass(false, 'purple', 'sm'), 'min-h-11 text-[11px]')}>Zaproś</button>
                </div>
              }
            />
          ) : (
            <>
              {online.length > 0 && (
                <>
                  <Section title="Teraz grają" count={online.length} tone="var(--gg-lime)" />
                  <ul className={LIST}>
                    {online.map((f, i) => (
                      <FriendRow key={f.friend.id} {...f} myRoom={myRoom} index={i} onChanged={load} />
                    ))}
                  </ul>
                </>
              )}
              {offline.length > 0 && (
                <>
                  <Section title={online.length > 0 ? 'Reszta ekipy' : 'Ekipa'} count={offline.length} tone="var(--gg-paper)" />
                  <ul className={LIST}>
                    {offline.map((f, i) => (
                      <FriendRow key={f.friend.id} {...f} myRoom={myRoom} index={online.length + i} onChanged={load} />
                    ))}
                  </ul>
                </>
              )}
            </>
          )
        )}

        {tab === 'zaproszenia' && !error && (
          !data ? <Loading /> : incoming.length + outgoing.length + blocked.length === 0 ? (
            <GGEmptyState
              icon={<GGIcon group="object" name="key" size={44} />}
              title="cisza w skrzynce"
              hint="Nowe zaproszenia pojawią się tu i w powiadomieniach"
            />
          ) : (
            <>
              {incoming.length > 0 && (
                <>
                  <Section title="Do Ciebie" count={incoming.length} tone="var(--gg-pink)" />
                  <ul className={LIST}>
                    {incoming.map((r, i) => <RequestRow key={r.id} entry={r} kind="incoming" index={i} onChanged={load} />)}
                  </ul>
                </>
              )}
              {outgoing.length > 0 && (
                <>
                  <Section title="Wysłane" count={outgoing.length} tone="var(--gg-cyan)" />
                  <ul className={LIST}>
                    {outgoing.map((r, i) => <RequestRow key={r.id} entry={r} kind="outgoing" index={i} onChanged={load} />)}
                  </ul>
                </>
              )}
              {blocked.length > 0 && (
                <>
                  <Section title="Zablokowani" count={blocked.length} tone="var(--gg-paper)" />
                  <ul className={LIST}>
                    {blocked.map((r, i) => <RequestRow key={r.id} entry={r} kind="blocked" index={i} onChanged={load} />)}
                  </ul>
                </>
              )}
            </>
          )
        )}

        {tab === 'szukaj' && <SearchPanel onChanged={load} />}
        {tab === 'sugestie' && <SuggestionsPanel onChanged={load} onInvite={() => choose('zapros')} />}
        {tab === 'zapros' && <InvitePanel />}
      </section>
    </div>
  )
}
