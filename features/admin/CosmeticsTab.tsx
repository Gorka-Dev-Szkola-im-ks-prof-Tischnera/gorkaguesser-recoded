'use client'

import { useState } from 'react'
import { RARITY_NAME, kindOf, rarityOf } from '@/features/shop/shopCatalog'
import { CosmeticFormModal } from './CosmeticFormModal'
import { availability, CATEGORIES } from './cosmeticWords'
import type { CosmeticsData, PanelCosmetic } from './load/cosmetics'
import { Note, Pager, Pill, SearchBox, Switch, Table } from './parts'
import { send } from './send'
import { ShopReset } from './ShopReset'
import { useDo } from './useDo'
import { useList, type ListQuery } from './useList'
import { day } from './when'
import { count, price } from './words'

const HEAD = ['Nazwa', 'Typ', 'Rzadkość', <span key="price" className="num">Cena</span>, 'Dostępność', 'W sklepie']

/** Kosmetyki: everything the shop sells or has sold, when it can be bought, and the form for it. */
export function CosmeticsTab({ data, query }: { data: CosmeticsData; query: ListQuery }) {
  const { now, pending, show } = useList(query)
  const { busy, note, run } = useDo<`on${number}`>()
  const [open, setOpen] = useState<number | 'new' | 'shelf' | null>(null)
  const edited = typeof open === 'number' ? data.rows.find((c) => c.id === open) : undefined

  const flip = (item: PanelCosmetic, on: boolean) => {
    const form = new FormData()
    form.set('isActive', String(on))
    void run(`on${item.id}`, () => send(`/api/admin/cosmetics/${item.id}`, 'PUT', form))
  }
  const states = [
    { id: '', name: 'Cała oferta' }, { id: 'stała', name: 'Stała oferta' }, { id: 'rotacja', name: 'Rotacja' },
    ...data.seasons,
    { id: 'zamknięte', name: 'Z zamkniętych sezonów' }, { id: 'limitowane', name: 'Limitowane i nagrody klas' }, { id: 'przecena', name: 'Przecenione' }, { id: 'wyłączone', name: 'Wyłączone' },
  ]

  return (
    <>
      <div className="bar2">
        <button type="button" className="b" onClick={() => setOpen('new')}>Dodaj kosmetyk</button>
        <button type="button" className="b g" onClick={() => setOpen('shelf')}>Wylosuj nową półkę</button>
        <small className="wp13-quiet">Przedmiot sezonu znika ze sklepu razem z sezonem i zostaje tylko u tych, którzy go mają.</small>
      </div>
      <div className="bar2">
        <SearchBox name="Szukaj kosmetyku" hint="Szukaj po nazwie albo opisie" value={query.q} onSearch={(q) => show({ q })} />
        <select className="inp" aria-label="Typ" value={now.typ} onChange={(e) => show({ typ: e.target.value })}>
          <option value="">Każdy typ</option>
          {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="inp" aria-label="Dostępność" value={now.stan} onChange={(e) => show({ stan: e.target.value })}>
          {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <small className="wp13-quiet" role="status">{count(data.total)} z {count(data.all)}</small>
      </div>
      <Note note={note} />
      <Table cols="1.6fr 1fr 1fr .8fr 1.1fr .7fr" head={HEAD} busy={pending} empty={!data.rows.length && 'Nic nie pasuje. Zmień filtr albo szukaj inaczej.'}>
        {data.rows.map((c) => {
          const when = availability(c, data.now)
          const on = busy === `on${c.id}` ? !c.isActive : c.isActive
          return (
            <div key={c.id} className={`tr ${on && !when.closed ? '' : 'off'}`}>
              <button type="button" className="wp13-open" aria-label={`Edytuj: ${c.name}`} onClick={() => setOpen(c.id)}><b>{c.name}</b></button>
              <span data-l="Typ">{kindOf(c)}</span>
              <span data-l="Rzadkość">{RARITY_NAME[rarityOf(c)]}</span>
              <span className="num" data-l="Cena">{c.price ? price(c.price, c.currency) : 'brak'}{c.sale && <span className="by">przecena {c.sale.percent}%{c.sale.endsAt && ` do ${day(c.sale.endsAt, data.now)}`}</span>}</span>
              <span data-l="Dostępność"><Pill tone={when.tone}>{when.name}</Pill>{when.note && <span className="by">{when.note}</span>}</span>
              <span data-l="W sklepie"><Switch name={`${c.name}: w sklepie`} on={on && !when.closed} disabled={when.closed || busy !== null} onFlip={(next) => flip(c, next)} /></span>
            </div>
          )
        })}
      </Table>
      <Pager page={data.page} pages={data.pages} disabled={pending} onPage={(strona) => show({ strona })} />
      {(open === 'new' || edited) && <CosmeticFormModal key={edited?.id ?? 'new'} item={edited ?? null} now={data.now} onClose={() => setOpen(null)} />}
      {open === 'shelf' && <ShopReset onClose={() => setOpen(null)} />}
    </>
  )
}
