'use client'

import { useEffect, useState } from 'react'
import { Sheet } from '@/components/redesign/ui'
import type { PlayerCard } from '@/lib/playerCosmetics'
import { PLAYER_SEARCH_MAX, PLAYER_SEARCH_MIN } from '@/lib/playerSearch'
import { Hit } from './Hit'

/** Finds a player by nick or name and leads to the profile. For guests too: it shows only what the ranking shows. */
export function FindSheet({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('')
  const [got, setGot] = useState<{ q: string; people: PlayerCard[] | null } | null>(null)
  const ask = q.trim()
  const short = ask.length < PLAYER_SEARCH_MIN

  useEffect(() => {
    if (short) return
    const stop = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(ask)}`, { signal: stop.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((people: PlayerCard[]) => setGot({ q: ask, people }))
        .catch(() => {
          if (!stop.signal.aborted) setGot({ q: ask, people: null })
        })
    }, 280)
    return () => {
      window.clearTimeout(timer)
      stop.abort()
    }
  }, [ask, short])

  const people = short ? [] : got?.people ?? []
  const said = short
    ? ask ? 'Jeszcze jeden znak' : 'Wystarczą 2 znaki'
    : got?.q !== ask ? 'Szukam…'
    : got.people === null ? 'Nie udało się wyszukać. Zmień coś i spróbuj jeszcze raz.'
    : people.length ? `Znaleziono: ${people.length}` : 'Nikogo takiego. Sprawdź pisownię.'
  return (
    <Sheet name="Szukaj gracza" note="Po nicku albo nazwie" onClose={onClose} width={560}>
      <label className="field wp9-field">
        <span aria-hidden className="ic wp9-find" />
        <input type="search" data-focus value={q} onChange={(e) => setQ(e.target.value)} maxLength={PLAYER_SEARCH_MAX} placeholder="Nick albo nazwa gracza" aria-label="Nick albo nazwa gracza" autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="search" />
      </label>
      <p className="wp9-said" role="status">{said}</p>
      <ul className="wp9-lil">
        {people.map((p) => <Hit key={p.id} who={p} />)}
      </ul>
    </Sheet>
  )
}
