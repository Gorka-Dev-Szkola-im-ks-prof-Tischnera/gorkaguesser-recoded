'use client'

import { useEffect, useState } from 'react'
import { BadgeRow } from '@/components/badges/BadgeRow'
import { Btn, Section } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import type { SearchEntry, SearchRelation, SuggestionEntry } from '@/lib/friendsShape'
import { PLAYER_SEARCH_MAX, PLAYER_SEARCH_MIN } from '@/lib/playerSearch'
import { sfx } from '@/lib/redesign/sfx'
import { level, many } from '../words'
import { nick, Person } from '../Person'
import { accept, ask, cancel } from './deeds'
import { hide, useSuggestions, why } from './MayKnow'

const together = (n: number) => `${n} ${many(n, 'wspólny znajomy', 'wspólnych znajomych', 'wspólnych znajomych')}`

/** Somebody who was found or suggested, with the one thing that makes sense for how you stand with them. */
function Found({ person: p, relation, line, onHide, changed }: { person: SearchEntry | SuggestionEntry; relation: SearchRelation; line: string; onHide?: () => void; changed: () => void }) {
  const { phone } = useLayout()
  const [now, setNow] = useState(relation)
  const [busy, setBusy] = useState(false)
  const run = async (deed: () => Promise<SearchRelation | null>) => {
    if (busy) return
    setBusy(true)
    const next = await deed()
    if (next) {
      setNow(next)
      changed()
    }
    setBusy(false)
  }
  return (
    <Person who={p} line={now === 'pending_sent' ? `Zaproszono · ${line}` : line} extra={<BadgeRow ids={p.badges} max={2} size={17} />}>
      {now === 'friends' && <span className="sent">W ekipie</span>}
      {now === 'none' && <Btn small data-sfx="none" aria-disabled={busy} aria-label={`Zaproś do znajomych: ${nick(p)}`} onClick={() => void run(() => ask(p, () => {
        setNow('none')
        changed()
      }))}>Zaproś</Btn>}
      {now === 'pending_sent' && <Btn tone="c" small className="wp9-ink" data-sfx="none" aria-disabled={busy} aria-label={`Wycofaj zaproszenie: ${nick(p)}`} onClick={() => void run(async () => ((await cancel(p)) ? 'none' : null))}>Wycofaj</Btn>}
      {now === 'pending_received' && <Btn tone="l" small data-sfx="none" aria-disabled={busy} aria-label={`Przyjmij zaproszenie od ${nick(p)}`} onClick={() => void run(async () => ((await accept(p)) ? 'friends' : null))}>Przyjmij</Btn>}
      {onHide && now === 'none' && <Btn tone="c" small className={`wp9-ink ${phone ? 'wp9-x' : ''}`} data-sfx="none" aria-label={`Ukryj podpowiedź: ${nick(p)}`} onClick={onHide}>{phone ? 'X' : 'Ukryj'}</Btn>}
    </Person>
  )
}

/** Players by nick, by name or by class. Until something is asked for, the suggestions. */
export function Search({ first, changed, onInvite }: { /** from the address: ?q= */ first: string; changed: () => void; onInvite?: () => void }) {
  const [q, setQ] = useState(first)
  const [klasa, setKlasa] = useState('')
  const [classes, setClasses] = useState<string[]>([])
  const [got, setGot] = useState<{ key: string; people: SearchEntry[] | null } | null>(null)
  const maybe = useSuggestions()
  const text = q.trim()
  const byText = text.length >= PLAYER_SEARCH_MIN
  const searching = byText || klasa !== ''
  const params = new URLSearchParams()
  if (byText) params.set('q', text)
  if (klasa) params.set('klasa', klasa)
  const key = params.toString()

  useEffect(() => {
    let alive = true
    fetch('/api/friends/search?classes=1')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { classes?: string[] } | null) => alive && setClasses(d?.classes ?? []))
      .catch(() => null)
    return () => {
      alive = false
    }
  }, [])
  useEffect(() => {
    if (!key) return
    const stop = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(`/api/friends/search?${key}`, { signal: stop.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d: { results?: SearchEntry[] }) => setGot({ key, people: d.results ?? [] }))
        .catch(() => {
          if (!stop.signal.aborted) setGot({ key, people: null })
        })
    }, 280)
    return () => {
      window.clearTimeout(timer)
      stop.abort()
    }
  }, [key])

  const people = searching ? got?.people : maybe
  const old = searching && got?.key !== key
  const hint = text.length === 1 ? 'Jeszcze jeden znak' : searching ? (old ? 'Szukam…' : got?.people ? `Znaleziono: ${got.people.length}` : '') : 'Min. 2 znaki albo wybierz klasę'
  return (
    <section aria-label="Szukaj">
      <div className="wp9-search">
        <label className="rww"><span className="field"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} maxLength={PLAYER_SEARCH_MAX} placeholder="Nick albo nazwa gracza" aria-label="Szukaj po nicku" autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search" /></span></label>
        {classes.length > 0 && (
          <span className="btnw">
            <select className="btn k sm wp9-pick" aria-label="Klasa" value={klasa} onChange={(e) => {
              setKlasa(e.target.value)
              sfx.play('tab')
            }}>
              <option value="">Klasa: wszystkie</option>
              {classes.map((c) => <option key={c} value={c}>Klasa: {c}</option>)}
            </select>
          </span>
        )}
      </div>
      <span className="hint" role="status">{hint}</span>
      {people && people.length > 0 && (
        <>
          <Section name={searching ? 'Wyniki' : 'Sugestie'} />
          <ul className={`flist ${old ? 'wp9-old' : ''}`} aria-busy={old}>
            {people.map((p) => 'relation' in p
              ? <Found key={`${p.id}${p.relation}`} person={p} relation={p.relation} line={[p.schoolClass && `klasa ${p.schoolClass}`, level(p), p.mutual > 0 && together(p.mutual)].filter(Boolean).join(' · ')} changed={changed} />
              : <Found key={p.id} person={p} relation="none" line={`${why(p)} · ${level(p)}`} onHide={() => hide(p)} changed={changed} />)}
          </ul>
        </>
      )}
      {people?.length === 0 && !old && (searching
        ? <div className="empty"><b>Nikogo takiego</b><p>Sprawdź pisownię albo zmień klasę.</p></div>
        : <div className="empty"><b>Na razie brak podpowiedzi</b><p>Zagraj versus albo dołącz do klasy, a tu pojawią się ludzie.</p>{onInvite && <Btn tone="y" onClick={onInvite}>Zaproś kogoś</Btn>}</div>)}
      {searching && !old && got?.people === null && <div className="empty" role="alert"><b>Szukanie nie działa</b><p>Sprawdź internet i wpisz to jeszcze raz.</p></div>}
    </section>
  )
}
