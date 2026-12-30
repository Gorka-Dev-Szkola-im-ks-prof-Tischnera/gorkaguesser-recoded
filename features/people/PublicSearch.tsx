'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { AppPage } from '@/components/redesign/app/AppPage'
import { openWhy, useGuestNick } from '@/components/redesign/app/guest'
import type { PlayerCard } from '@/lib/playerCosmetics'
import { PLAYER_SEARCH_MAX, PLAYER_SEARCH_MIN } from '@/lib/playerSearch'
import { money } from '@/components/redesign/Island'
import { Hit } from './Hit'
import { Staff } from './Staff'
import { count } from './words'

export interface Found extends PlayerCard {
  totalScore: number
  gamesPlayed: number
  isAdmin: boolean
  isModerator: boolean
}

/** /search for somebody without an account: players by nick or name, the same list the server found for the address. */
export function PublicSearch({ asked, people }: { /** what the list is for */ asked: string; people: Found[] }) {
  const router = useRouter()
  const { shown } = useGuestNick()
  const [q, setQ] = useState(asked)
  const [busy, start] = useTransition()
  const text = q.trim()

  useEffect(() => {
    if (text === asked) return
    const timer = setTimeout(() => start(() => router.replace(text ? `/search?q=${encodeURIComponent(text)}` : '/search', { scroll: false })), 350)
    return () => clearTimeout(timer)
  }, [text, asked, router])

  const short = text.length < PLAYER_SEARCH_MIN
  const hint = short ? (text ? 'Jeszcze jeden znak' : 'Min. 2 znaki') : busy || text !== asked ? 'Szukam…' : people.length ? `Znaleziono: ${people.length}` : ''
  return (
    <AppPage name="Szukaj graczy" title="SZUKAJ" icon="ic-compass" look="friends" max={[62, 96]} tape="Po nicku albo nazwie">
      <form action="/search" role="search" className="wp9-search" onSubmit={(e) => e.preventDefault()}>
        <label className="rww"><span className="field"><span aria-hidden className="ic wp9-find" /><input type="search" name="q" value={q} onChange={(e) => setQ(e.target.value)} maxLength={PLAYER_SEARCH_MAX} placeholder="Nick albo nazwa gracza" aria-label="Szukaj po nicku" autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search" /></span></label>
      </form>
      <span className="hint" role="status">{hint}</span>
      {!short && people.length > 0 && (
        <ul className={`flist ${text === asked ? '' : 'wp9-old'}`} aria-busy={text !== asked}>
          {people.map((p) => <Hit key={p.id} who={p} ground extra={<Staff who={p} />} line={[p.displayName && p.displayName !== p.username && `@${p.username}`, count(p.gamesPlayed, 'gra', 'gry', 'gier'), `${money(p.totalScore)} pkt`].filter(Boolean).join(' · ')} />)}
        </ul>
      )}
      {!short && !people.length && text === asked && <div className="empty"><b>Nikogo takiego</b><p>Sprawdź pisownię albo wpisz krótszy kawałek nicku.</p></div>}
      {short && <div className="empty"><span aria-hidden className="ic a-hand" style={{ width: 96, height: 96 }} /><b>Kogo szukamy?</b><p>Wpisz nick, a zobaczysz profil, poziom i wyniki.</p></div>}
      <div className="rww wp9-guest">
        <button type="button" className="mebar" onClick={() => openWhy('friends')}>
          <span aria-hidden className="ic j-ghost" style={{ width: 36, height: 38 }} />
          <span className="gg-grow">{shown}<small>Zaloguj się, żeby zaprosić kogoś do ekipy</small></span>
        </button>
      </div>
    </AppPage>
  )
}
