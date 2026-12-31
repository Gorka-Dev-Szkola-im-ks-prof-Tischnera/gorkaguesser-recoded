'use client'

import { useState } from 'react'
import { CopyButton } from './CopyButton'
import { Dialog, Field, Note } from './parts'
import { send } from './send'
import { useDo } from './useDo'
import { many, purse } from './words'

/** POST /api/admin/codes/generate makes no more in one go. */
const MOST = 100

const digits = (typed: string) => typed.replace(/\D/g, '')

/** One-time codes by the dozen, for prizes on paper. */
export function ManyCodes({ onClose }: { onClose: () => void }) {
  const { busy, note, run } = useDo()
  const [draft, setDraft] = useState({ count: '5', coins: '100', gems: '0' })
  const [made, setMade] = useState<string[]>([])

  const prize = { coins: Number(draft.coins), gems: Number(draft.gems) }
  const count = Number(draft.count)
  const problem = !(count >= 1 && count <= MOST) ? `Od 1 do ${MOST} kodów naraz` : !prize.coins && !prize.gems ? 'Wpisz, ile monet albo klejnotów daje każdy' : null

  const make = async () => {
    const done = await run('make', () => send<{ codes: string[] }>('/api/admin/codes/generate', 'POST', { count, ...prize }), (r) => `Gotowe: ${many(r.codes.length, 'kod', 'kody', 'kodów')}, każdy daje ${purse(prize)}.`)
    if (done) setMade(done.codes)
  }

  return (
    <Dialog name="Wiele kodów naraz" note="Losowe i jednorazowe: każdy działa tylko dla pierwszej osoby." onClose={onClose}>
      <form className="wp13-line" onSubmit={(e) => { e.preventDefault(); if (!problem) void make() }}>
        <Field name="Ile kodów"><input className="inp wp13-short" type="text" inputMode="numeric" value={draft.count} maxLength={3} onChange={(e) => setDraft({ ...draft, count: digits(e.target.value) })} /></Field>
        <Field name="Monety"><input className="inp wp13-short" type="text" inputMode="numeric" value={draft.coins} maxLength={6} onChange={(e) => setDraft({ ...draft, coins: digits(e.target.value) })} /></Field>
        <Field name="Klejnoty"><input className="inp wp13-short" type="text" inputMode="numeric" value={draft.gems} maxLength={6} onChange={(e) => setDraft({ ...draft, gems: digits(e.target.value) })} /></Field>
        <button type="submit" className="b" disabled={problem !== null || busy !== null}>{busy ? 'Losuję…' : 'Wygeneruj'}</button>
      </form>
      {problem && <small className="wp13-quiet">{problem}</small>}
      <Note note={note} />
      {made.length > 0 && (
        <div className="grp">
          <div className="row2"><CopyButton text={made.join('\n')} what="wszystkie kody" name="Kopiuj wszystkie" /></div>
          <div className="wp13-made">{made.map((code) => <div key={code} className="cop"><b className="wp13-mono">{code}</b><CopyButton text={code} what={`kod ${code}`} /></div>)}</div>
        </div>
      )}
    </Dialog>
  )
}
