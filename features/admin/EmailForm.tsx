'use client'

import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import type { NewsData } from './load/news'
import { Field, Note, SearchBox } from './parts'
import { send } from './send'
import { useDo } from './useDo'
import { useList, type ListQuery } from './useList'
import { count } from './words'

/** POST /api/admin/send-email takes no more. */
const LONGEST = 10_000
const ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const TEMPLATES = [
  { name: 'Odpowiedź na zgłoszenie', subject: 'Odpowiedź na Twoje zgłoszenie', body: 'Cześć,\n\ndzięki za wiadomość.\n\n[Twoja odpowiedź]\n\nPozdrawiamy,\nekipa GórkaGuesser' },
  { name: 'Ostrzeżenie', subject: 'Ostrzeżenie na Twoim koncie', body: 'Cześć,\n\nTwoje konto dostało ostrzeżenie. Powód:\n\n[Powód]\n\nPrzeczytaj proszę regulamin. Trzecie ostrzeżenie blokuje konto.\n\nPozdrawiamy,\nekipa GórkaGuesser' },
  { name: 'Nowości w grze', subject: 'Nowości w GórkaGuesser', body: 'Cześć,\n\nw grze jest coś nowego:\n\n[Co nowego]\n\nDo zobaczenia na mapie!\nekipa GórkaGuesser' },
]

/** An e-mail to one address, a player's or any other. `?do=` in the address fills in whom it is for. */
export function EmailForm({ people, query }: { people: NewsData['people']; query: ListQuery }) {
  const given = useSearchParams().get('do') ?? ''
  const { show } = useList(query)
  const { busy, note, setNote, run } = useDo<'send'>()
  const [draft, setDraft] = useState({ to: given, subject: '', body: '' })
  /** what a template wrote over */
  const [before, setBefore] = useState<typeof draft | null>(null)
  /** emptied by a new key once somebody is picked */
  const [round, setRound] = useState(0)
  const set = (change: Partial<typeof draft>) => {
    setNote(null)
    setDraft({ ...draft, ...change })
  }
  const to = draft.to.trim()

  const pick = (email: string) => {
    set({ to: email })
    setRound(round + 1)
    show({ q: '' })
  }
  const startFrom = ({ subject, body }: (typeof TEMPLATES)[number]) => {
    setBefore(draft.body.trim() ? draft : null)
    set({ subject, body })
  }
  const post = async () => {
    if (await run('send', () => send('/api/admin/send-email', 'POST', { to, subject: draft.subject, body: draft.body }), `Mail wysłany do ${to}. Panel go nie zapisuje, więc zachowaj kopię, jeśli będzie potrzebna.`)) setDraft({ to: '', subject: '', body: '' })
  }

  return (
    <section className="card" aria-label="Mail do jednej osoby">
      <h2 className="h2">Mail do jednej osoby</h2>
      <div className="wp13-find">
        <SearchBox key={round} name="Szukaj gracza" hint="Znajdź gracza po nicku albo mailu" value={round ? '' : query.q} onSearch={(q) => show({ q })} />
        {query.q && (
          <div role="status" className="wp13-found">
            {people.map((p) => <button key={p.id} type="button" onClick={() => pick(p.email)}><b>{p.username}</b> {p.email}</button>)}
            {!people.length && <p className="wp13-quiet">Nikogo takiego z mailem nie ma.</p>}
          </div>
        )}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void post() }}>
        <Field name="Do kogo" wide><input className="inp" type="email" value={draft.to} maxLength={254} autoComplete="off" placeholder="adres@szkola.pl" onChange={(e) => set({ to: e.target.value })} /></Field>
        <div className="wp13-gap"><Field name="Temat" wide><input className="inp" type="text" value={draft.subject} maxLength={200} onChange={(e) => set({ subject: e.target.value })} /></Field></div>
        <div className="row2 wp13-gap" role="group" aria-label="Szablony">
          <small className="wp13-quiet">Zacznij od szablonu:</small>
          {TEMPLATES.map((t) => <button key={t.name} type="button" className="b g s" onClick={() => startFrom(t)}>{t.name}</button>)}
          {before && <button type="button" className="b g s" onClick={() => { setDraft(before); setBefore(null) }}>Cofnij, wróć do mojego tekstu</button>}
        </div>
        <div className="wp13-gap"><Field name="Treść" note={`${count(draft.body.length)} z ${count(LONGEST)} znaków`} wide><textarea className="inp wp13-letter" rows={10} value={draft.body} maxLength={LONGEST} onChange={(e) => set({ body: e.target.value })} /></Field></div>
        <div className="row2 wp13-gap">
          <button type="submit" className="b" disabled={!ADDRESS.test(to) || !draft.subject.trim() || !draft.body.trim() || busy !== null}>{busy ? 'Wysyłam…' : 'Wyślij maila'}</button>
          <small className="wp13-quiet">Przyjdzie z noreply@gorkaguesser.pl. Na ten adres nie da się odpisać.</small>
        </div>
      </form>
      <Note note={note} />
    </section>
  )
}
