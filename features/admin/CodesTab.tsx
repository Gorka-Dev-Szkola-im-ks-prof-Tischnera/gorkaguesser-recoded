'use client'

import { useState } from 'react'
import { CodeCard } from './CodeCard'
import type { CodesData, CodeState } from './load/codes'
import { ManyCodes } from './ManyCodes'
import { Note, Pager, Pill, SearchBox, Segs, Table } from './parts'
import { send } from './send'
import { useDo } from './useDo'
import { useList, type ListQuery } from './useList'
import { dateOf, fromLocalInput } from './when'
import { count, purse } from './words'

const HEAD = ['Kod', 'Nagroda', <span key="uses" className="num">Użycia</span>, 'Wygasa', 'Status']
const STATE: Record<CodeState, { name: string; tone: '' | 'ok' | 'bad' }> = {
  active: { name: 'Aktywny', tone: 'ok' },
  used: { name: 'Wyczerpany', tone: '' },
  expired: { name: 'Wygasł', tone: 'bad' },
  off: { name: 'Wyłączony', tone: '' },
}

/** Kody: words that turn into coins and gems. */
export function CodesTab({ data, query }: { data: CodesData; query: ListQuery }) {
  const { now, pending, show } = useList(query)
  const [open, setOpen] = useState<number | 'many' | null>(null)
  const code = typeof open === 'number' ? data.rows.find((c) => c.id === open) : undefined
  const filters = [{ id: '', name: 'Wszystkie' }, { id: 'aktywne', name: `Aktywne (${data.active})` }, { id: 'jednorazowe', name: 'Jednorazowe' }, { id: 'wielorazowe', name: 'Dla każdego' }]

  return (
    <>
      <NewCode now={data.now} />
      <div className="bar2">
        <SearchBox name="Szukaj kodu" hint="Szukaj kodu" value={query.q} onSearch={(q) => show({ q })} />
        <Segs name="Filtr kodów" value={now.stan} items={filters} onPick={(stan) => show({ stan })} />
        <small className="wp13-quiet" role="status">{count(data.total)} z {count(data.all)}</small>
        <button type="button" className="b g wp13-end" onClick={() => setOpen('many')}>Wygeneruj wiele naraz</button>
      </div>
      <Table cols="1.2fr 1fr .8fr 1fr .8fr" head={HEAD} busy={pending} empty={!data.rows.length && (data.all ? 'Nic nie pasuje. Zmień filtr albo szukaj inaczej.' : 'Nie ma jeszcze żadnego kodu. Utwórz pierwszy powyżej.')}>
        {data.rows.map((c) => (
          <div key={c.id} className={`tr ${c.state === 'active' ? '' : 'off'}`}>
            <button type="button" className="wp13-open wp13-mono" aria-label={`Szczegóły kodu ${c.code}`} onClick={() => setOpen(c.id)}><b>{c.code}</b></button>
            <span data-l="Nagroda">{purse(c) || 'nic'}</span>
            <span className="num" data-l="Użycia">{c.once ? `${c.uses} / 1` : count(c.uses)}</span>
            <span data-l="Wygasa">{c.expiresAt ? dateOf(c.expiresAt) : 'bez terminu'}</span>
            <span data-l="Status"><Pill tone={STATE[c.state].tone}>{STATE[c.state].name}</Pill></span>
          </div>
        ))}
      </Table>
      <Pager page={data.page} pages={data.pages} disabled={pending} onPage={(strona) => show({ strona })} />
      {open === 'many' && <ManyCodes onClose={() => setOpen(null)} />}
      {code && <CodeCard code={code} now={data.now} onClose={() => setOpen(null)} />}
    </>
  )
}

const EMPTY = { code: '', coins: '500', gems: '0', once: false, until: '' }
/** A shorter one the player's own field does not let through (features/pass/CodeBox.tsx); it takes letters without tails and digits. */
const SHORTEST = 4

function NewCode({ now }: { now: string }) {
  const { busy, note, setNote, run } = useDo()
  const [draft, setDraft] = useState(EMPTY)
  const set = (change: Partial<typeof EMPTY>) => {
    setNote(null)
    setDraft({ ...draft, ...change })
  }
  const digits = (typed: string) => typed.replace(/\D/g, '')

  const [coins, gems] = [Number(draft.coins), Number(draft.gems)]
  const expiresAt = fromLocalInput(draft.until)
  const problem = draft.code && draft.code.length < SHORTEST ? `Kod ma od ${SHORTEST} do 16 liter i cyfr` : !coins && !gems ? 'Wpisz, ile monet albo klejnotów daje' : expiresAt && expiresAt <= now ? 'Ten termin już minął' : null

  const create = async () => {
    const body = { ...(draft.code && { code: draft.code }), type: draft.once ? 'one_time' : 'permanent', coins, gems, ...(expiresAt && { expiresAt }) }
    const made = await run('create', () => send<{ code: string }>('/api/admin/codes', 'POST', body), (c) => `Kod ${c.code} działa.`)
    if (made) setDraft({ ...draft, code: '' })
  }

  return (
    <form className="wp13-create" onSubmit={(e) => { e.preventDefault(); if (!problem) void create() }}>
      <div className="bar2">
        <input className="inp wp13-code" type="text" aria-label="Nowy kod. Zostaw puste, a wylosuje się sam" placeholder="NOWY KOD" title="Puste: wylosuje się sam" value={draft.code} maxLength={16} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} />
        <label className="wp13-unit"><input className="inp" type="text" inputMode="numeric" aria-label="Nagroda w monetach" value={draft.coins} maxLength={6} onChange={(e) => set({ coins: digits(e.target.value) })} />monet</label>
        <label className="wp13-unit"><input className="inp" type="text" inputMode="numeric" aria-label="Nagroda w klejnotach" value={draft.gems} maxLength={6} onChange={(e) => set({ gems: digits(e.target.value) })} />klejnotów</label>
        <select className="inp" aria-label="Kto może użyć" value={draft.once ? 'once' : 'all'} onChange={(e) => set({ once: e.target.value === 'once' })}>
          <option value="all">Każdy po razie</option>
          <option value="once">Tylko pierwsza osoba</option>
        </select>
        <label className="wp13-unit">wygasa<input className="inp" type="datetime-local" value={draft.until} onChange={(e) => set({ until: e.target.value })} /></label>
        <button type="submit" className="b" disabled={problem !== null || busy !== null}>{busy ? 'Tworzę…' : 'Utwórz kod'}</button>
      </div>
      {problem && <small className="wp13-quiet">{problem}</small>}
      <Note note={note} />
    </form>
  )
}
