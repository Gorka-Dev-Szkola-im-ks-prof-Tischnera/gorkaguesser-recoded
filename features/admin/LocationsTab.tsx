'use client'

import { useState } from 'react'
import { floorLabel } from '@/lib/constants'
import type { LocationsData, LocationState, PanelLocation } from './load/locations'
import { LocationForm } from './LocationForm'
import { LocationThumb } from './LocationThumb'
import { NewLocation } from './NewLocation'
import { Pager, Pill, SearchBox, Segs, Side, Table } from './parts'
import { useList, type ListQuery } from './useList'
import { usePicked } from './usePicked'
import { ago } from './when'
import { count } from './words'

const HEAD = ['Podgl.', 'Nazwa', 'Pozycja', <span key="plays" className="num">Gry</span>, <span key="avg" className="num">Śr. wynik</span>, 'Status']
const STATE: Record<LocationState, { name: string; tone: '' | 'ok' | 'w2' | 'bad' }> = {
  visible: { name: 'Widoczna', tone: 'ok' },
  hidden: { name: 'Ukryta', tone: '' },
  pending: { name: 'Do sprawdzenia', tone: 'w2' },
  rejected: { name: 'Odrzucona', tone: 'bad' },
}

function origin({ by, state, createdAt }: PanelLocation, now: string) {
  const when = ago(createdAt, now)
  if (state === 'pending') return `${by ? `zgłosił: ${by}` : 'zgłoszona'} · ${when}`
  return by ? `autor: ${by} · ${when}` : `dodana ${when}`
}

/** Lokalizacje: every panorama of the game with its target pin, and the ones players sent in. */
export function LocationsTab({ data, query, isAdmin }: { data: LocationsData; query: ListQuery; isAdmin: boolean }) {
  const { now, pending, show } = useList(query)
  const { row, open, pick, patch } = usePicked(data.rows)
  const [adding, setAdding] = useState<number | null>(null)
  const place = adding === null ? row : undefined

  const look = (change: Partial<ListQuery>) => {
    pick(null)
    setAdding(null)
    show(change)
  }
  const filters = [{ id: '', name: 'Wszystkie' }, { id: 'widoczne', name: 'Widoczne' }, { id: 'ukryte', name: 'Ukryte' }, { id: 'sprawdź', name: `Do sprawdzenia (${data.pending})` }]

  return (
    <div className="cols wp13-form">
      <div>
        <div className="bar2">
          <SearchBox name="Szukaj lokalizacji" hint="Szukaj po nazwie" value={query.q} onSearch={(q) => look({ q })} />
          <Segs name="Filtr lokalizacji" value={now.stan} items={filters} onPick={(stan) => look({ stan })} />
          {isAdmin && <button type="button" className="b wp13-end" onClick={() => setAdding((adding ?? 0) + 1)}>Dodaj panoramę</button>}
        </div>
        <Table cols="76px 1.5fr .9fr .5fr .7fr .9fr" head={HEAD} busy={pending} empty={!data.rows.length && (query.stan === 'sprawdź' && !query.q ? 'Wszystko sprawdzone. Nikt nic nowego nie wysłał.' : 'Nic nie pasuje. Zmień filtr albo dodaj panoramę.')}>
          {data.rows.map((l) => (
            <button key={l.id} type="button" className={`tr wp13-tall ${l.id === place?.id ? 'sel' : ''} ${l.state === 'hidden' || l.state === 'rejected' ? 'off' : ''}`} aria-pressed={l.id === place?.id} onClick={() => { setAdding(null); pick(l) }}>
              <LocationThumb id={l.id} />
              <span><b>{l.name}</b><small className="by">{origin(l, data.now)}</small></span>
              <span data-l="Pozycja">{floorLabel(l.building, l.floor)}{l.also.length > 0 && ` +${l.also.length}`}</span>
              <span className="num" data-l="Gry">{l.plays ? count(l.plays) : ''}</span>
              <span className="num" data-l="Śr. wynik">{l.average === null ? '' : count(Math.round(l.average))}</span>
              <span><Pill tone={STATE[l.state].tone}>{STATE[l.state].name}</Pill></span>
            </button>
          ))}
        </Table>
        <Pager page={data.page} pages={data.pages} disabled={pending} onPage={(strona) => look({ strona })} />
      </div>
      <Side name={place ? place.name : 'Nowa panorama'} open={open || adding !== null} onClose={() => { setAdding(null); pick(null) }}>
        {place ? <LocationForm key={place.id} place={place} isAdmin={isAdmin} onChange={patch} /> : isAdmin ? <NewLocation key={`new${adding ?? 0}`} /> : <p>Wybierz lokalizację z listy.</p>}
      </Side>
    </div>
  )
}
