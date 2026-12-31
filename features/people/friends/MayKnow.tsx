'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { PlayerName } from '@/components/player'
import { say } from '@/components/redesign/app/say'
import { Btn, Section } from '@/components/redesign/ui'
import type { SearchRelation, SuggestionEntry } from '@/lib/friendsShape'
import { many } from '../words'
import { Face } from '../Face'
import { nick, profileOf } from '../Person'
import { ask } from './deeds'

/** Suggestions the player has put away. Until the next visit, as long as the page lives. */
const useHidden = create<{ ids: ReadonlySet<number> }>(() => ({ ids: new Set() }))

export function hide(p: SuggestionEntry) {
  const without = (id: number) => (s: { ids: ReadonlySet<number> }) => ({ ids: new Set([...s.ids].filter((x) => x !== id)) })
  useHidden.setState((s) => ({ ids: new Set(s.ids).add(p.id) }))
  say(`Ukryto podpowiedź: ${nick(p)}`, { sound: 'close', undo: () => useHidden.setState(without(p.id)) })
}

export function useSuggestions(): SuggestionEntry[] | null {
  const [list, setList] = useState<SuggestionEntry[] | null>(null)
  const hidden = useHidden((s) => s.ids)
  useEffect(() => {
    let alive = true
    fetch('/api/friends/suggestions')
      .then((r) => (r.ok ? r.json() : { suggestions: [] }))
      .then((d: { suggestions?: SuggestionEntry[] }) => alive && setList(d.suggestions ?? []))
      .catch(() => alive && setList([]))
    return () => {
      alive = false
    }
  }, [])
  return list && list.filter((p) => !hidden.has(p.id))
}

/** Why somebody is suggested, the strongest reason first. */
export function why(p: SuggestionEntry): string {
  if (p.reasons.includes('class')) return 'Z Twojej klasy'
  if (p.reasons.includes('mutual')) return `${p.mutual} ${many(p.mutual, 'wspólny znajomy', 'wspólnych znajomych', 'wspólnych znajomych')}`
  return 'Graliście niedawno'
}

function Card({ person: p, changed }: { person: SuggestionEntry; changed: () => void }) {
  const [state, setState] = useState<SearchRelation | 'busy'>('none')
  const invite = async () => {
    if (state !== 'none') return
    setState('busy')
    const now = await ask(p, () => {
      setState('none')
      changed()
    })
    setState(now ?? 'none')
    if (now) changed()
  }
  return (
    <li className="rww">
      <div className="fcard">
        {(state === 'none' || state === 'busy') && <button type="button" className="fcx" aria-label={`Ukryj podpowiedź: ${nick(p)}`} data-sfx="none" onClick={() => hide(p)}>X</button>}
        <Link href={profileOf(p)} className="wp9-look" aria-label={`Profil gracza ${nick(p)}`}><Face who={p} size={60} /></Link>
        <b className="cut1"><PlayerName name={nick(p)} nameEffect={p.cosmetics.nameEffect} fontName={p.cosmetics.fontName} /></b>
        <small>{why(p)}</small>
        {state === 'friends' ? <span className="sent">W ekipie</span> : state === 'pending_sent' ? <span className="sent">Zaproszono</span> : <Btn tone="y" small data-sfx="none" aria-label={`Zaproś do znajomych: ${nick(p)}`} onClick={invite}>Zaproś</Btn>}
      </div>
    </li>
  )
}

/** People from the player's class, from their games and friends of friends, as a row of cards. */
export function MayKnow({ changed }: { changed: () => void }) {
  const list = useSuggestions()
  if (!list?.length) return null
  return (
    <section aria-label="Może ich znasz">
      <Section name="Może ich znasz" note="z klasy i z gier" />
      <ul className="fmay">{list.map((p) => <Card key={p.id} person={p} changed={changed} />)}</ul>
    </section>
  )
}
