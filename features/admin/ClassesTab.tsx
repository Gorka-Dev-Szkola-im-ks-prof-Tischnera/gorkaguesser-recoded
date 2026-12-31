'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { ClassesData, PanelClass } from './load/classes'
import { Field, Note, Pill, Side, Table } from './parts'
import { send } from './send'
import { useDo } from './useDo'
import { count } from './words'

const NAME_MAX = 12
const MOTTO_MAX = 80
/** Read well under white letters. */
const COLOURS = [
  { code: '#FF3D9A', name: 'różowy' }, { code: '#7B2FF2', name: 'fioletowy' }, { code: '#22C9E0', name: 'błękitny' }, { code: '#8FD41F', name: 'zielony' },
  { code: '#FF6B1A', name: 'pomarańczowy' }, { code: '#FFD02E', name: 'żółty' }, { code: '#E5484D', name: 'czerwony' }, { code: '#0FA394', name: 'morski' },
]

/** Klasy: the classes players belong to. */
export function ClassesTab({ data }: { data: ClassesData }) {
  const [open, setOpen] = useState<number | 'new' | null>(null)
  const picked = data.rows.find((c) => c.id === open)
  const head = ['Klasa', 'Motto', <span key="people" className="num">Osoby</span>, <span key="points" className="num">Punkty, sezon {data.season}</span>, 'Karnet klasy']
  return (
    <div className="cols wp13-form">
      <div>
        <div className="bar2">
          <small className="wp13-quiet">{count(data.rows.filter((c) => c.isActive).length)} w grze, {count(data.rows.filter((c) => !c.isActive).length)} schowanych</small>
          <button type="button" className="b wp13-end" onClick={() => setOpen('new')}>Nowa klasa</button>
        </div>
        <Table cols="1.1fr 1.6fr .6fr 1fr 1fr" head={head} empty={!data.rows.length && 'Nie ma jeszcze żadnej klasy. Dodaj pierwszą.'}>
          {data.rows.map((c) => (
            <button key={c.id} type="button" className={`tr ${c.id === picked?.id ? 'sel' : ''} ${c.isActive ? '' : 'off'}`} aria-pressed={c.id === picked?.id} onClick={() => setOpen(c.id)}>
              <span className="wp13-class"><i style={{ background: c.color }} /><b>{c.name}</b>{!c.isActive && <Pill>schowana</Pill>}</span>
              <span data-l="Motto">{c.motto || 'brak'}</span>
              <span className="num" data-l="Osoby">{count(c.members)}</span>
              <span className="num" data-l="Punkty">{count(c.points)}</span>
              <span data-l="Karnet klasy">{c.rewards < data.tiers ? <Pill tone="w2">{c.rewards} z {data.tiers} nagród</Pill> : `${data.tiers} nagród`}</span>
            </button>
          ))}
        </Table>
      </div>
      <Side name={picked ? `Klasa ${picked.name}` : 'Nowa klasa'} open={open !== null} onClose={() => setOpen(null)}>
        {picked ? <EditClass key={picked.id} of={picked} tiers={data.tiers} /> : <NewClass />}
      </Side>
    </div>
  )
}

interface Look {
  color: string
  motto: string
}

/** The colour and the motto, the same in both forms. */
function LookFields({ look, onChange }: { look: Look; onChange: (change: Partial<Look>) => void }) {
  return (
    <>
      <fieldset className="wp13-colours wp13-gap">
        <legend>Kolor</legend>
        {COLOURS.map((c) => (
          <label key={c.code} style={{ background: c.code }} title={c.name}>
            <input type="radio" name="colour" aria-label={c.name} checked={look.color.toUpperCase() === c.code} onChange={() => onChange({ color: c.code })} />
          </label>
        ))}
        <span className="wp13-colour"><input type="color" aria-label="Inny kolor" title="Inny kolor" value={look.color} onChange={(e) => onChange({ color: e.target.value })} /></span>
      </fieldset>
      <div className="wp13-gap"><Field name="Motto" note="Może zostać puste" wide><input className="inp" type="text" value={look.motto} maxLength={MOTTO_MAX} onChange={(e) => onChange({ motto: e.target.value })} /></Field></div>
    </>
  )
}

function NewClass() {
  const { busy, note, setNote, run } = useDo<'add'>()
  const [draft, setDraft] = useState({ name: '', color: COLOURS[0].code, motto: '' })
  const set = (change: Partial<typeof draft>) => {
    setNote(null)
    setDraft({ ...draft, ...change })
  }
  const add = async () => {
    const made = await run('add', () => send<{ clan: { name: string } }>('/api/admin/clans', 'POST', { ...draft, name: draft.name.trim(), motto: draft.motto.trim() }), (d) => `Klasa ${d.clan.name} dodana, razem z karnetem.`)
    if (made) setDraft({ ...draft, name: '', motto: '' })
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); void add() }}>
      <h3>Nowa klasa</h3>
      <p>Nazwy nie da się potem zmienić: jest w adresie strony i w tytułach, które klasa zdobywa. Karnet z nagrodami powstaje od razu.</p>
      <div className="wp13-gap"><Field name="Nazwa" wide><input className="inp" type="text" value={draft.name} maxLength={NAME_MAX} autoComplete="off" placeholder="np. 2B" onChange={(e) => set({ name: e.target.value })} /></Field></div>
      <LookFields look={draft} onChange={set} />
      <button type="submit" className="b wp13-below" disabled={!draft.name.trim() || busy !== null}>{busy ? 'Dodaję…' : 'Dodaj klasę'}</button>
      <Note note={note} />
    </form>
  )
}

function EditClass({ of, tiers }: { of: PanelClass; tiers: number }) {
  const { busy, note, setNote, run } = useDo<'look' | 'active' | 'pass'>()
  const [look, setLook] = useState<Look>({ color: of.color, motto: of.motto })
  const change = (what: 'look' | 'active' | 'pass', body: object, done: string) => run(what, () => send(`/api/admin/clans/${of.id}`, 'PATCH', body), done)
  const same = look.color.toLowerCase() === of.color.toLowerCase() && look.motto.trim() === of.motto
  return (
    <>
      <h3>{of.name}</h3>
      <p>{of.isActive ? <Link href={`/klasy/${of.slug}`}>Zobacz stronę klasy</Link> : 'Schowana: nie ma jej na liście klas i nie zbiera punktów. Uczniowie i punkty zostają.'}</p>
      <form onSubmit={(e) => { e.preventDefault(); void change('look', { color: look.color, motto: look.motto.trim() }, 'Zapisane.') }}>
        <LookFields look={look} onChange={(next) => { setNote(null); setLook({ ...look, ...next }) }} />
        <button type="submit" className="b wp13-below" disabled={same || busy !== null}>{busy === 'look' ? 'Zapisuję…' : 'Zapisz'}</button>
      </form>
      {of.rewards < tiers && (
        <div className="grp">
          <b>Karnet ma {of.rewards} z {tiers} nagród</b>
          <button type="button" className="b g" disabled={busy !== null} onClick={() => change('pass', { rebuildTrack: true }, 'Brakujące nagrody dodane. Te, które były, zostały bez zmian.')}>Uzupełnij karnet</button>
        </div>
      )}
      <div className="grp">
        <b>Koniec szkoły albo nowa nazwa</b>
        <button type="button" className="b g" disabled={busy !== null} onClick={() => change('active', { isActive: !of.isActive }, of.isActive ? `Klasa ${of.name} schowana.` : `Klasa ${of.name} znowu jest w grze.`)}>{of.isActive ? 'Schowaj klasę' : 'Przywróć klasę'}</button>
      </div>
      <Note note={note} />
    </>
  )
}
