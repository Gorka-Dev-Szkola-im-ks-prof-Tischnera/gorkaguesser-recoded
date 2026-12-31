'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTransition } from 'react'
import { CONTACT_CATEGORIES, contactCategoryMeta } from '@/app/(app)/contact/categories'
import type { MessagesData } from '@/features/admin/load/messages'
import { Pager, Pill, SearchBox, Segs, Side, Table } from '@/features/admin/parts'
import { useList, type ListQuery } from '@/features/admin/useList'
import { ago } from '@/features/admin/when'
import { count } from '@/features/admin/words'
import { Talk } from './Talk'
import { THREAD_STATES } from './threadStates'

const HEAD = ['Kto', 'Temat', 'Dotyczy', 'Stan', 'Ostatnio']

/** Wiadomości: what players write through /contact. The open one is in the address (?thread=12), so a notification leads straight to it. */
export function MessagesTab({ data, query, isAdmin }: { data: MessagesData; query: ListQuery; isAdmin: boolean }) {
  const { now, pending, show } = useList(query)
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [refreshing, start] = useTransition()
  const open = Number(params.get('thread')) || null

  const pick = (id: number | null) => {
    const next = new URLSearchParams(params)
    if (id) next.set('thread', String(id))
    else next.delete('thread')
    window.history.replaceState(null, '', `${pathname}?${next}`)
  }

  return (
    <div className="cols wp13-talks">
      <div>
        <div className="bar2">
          <SearchBox name="Szukaj wiadomości" hint="Szukaj po nicku albo treści" value={query.q} onSearch={(q) => show({ q })} />
          <Segs name="Filtr wiadomości" value={now.stan} items={[{ id: '', name: `Otwarte (${data.open})` }, { id: 'wszystkie', name: 'Wszystkie' }]} onPick={(stan) => show({ stan })} />
          <select className="inp" aria-label="Czego dotyczą" value={now.typ} onChange={(e) => show({ typ: e.target.value })}>
            <option value="">Każdy temat</option>
            {CONTACT_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label} ({data.kinds[c.slug]})</option>)}
          </select>
          <button type="button" className="b g" disabled={refreshing} onClick={() => start(() => router.refresh())}>Odśwież</button>
          <small className="wp13-quiet" role="status">{count(data.total)} z {count(data.all)}</small>
        </div>
        <Table cols="1fr 1.9fr .8fr .9fr 1fr" head={HEAD} busy={pending} empty={!data.rows.length && (query.q || query.typ ? 'Nic nie pasuje. Zmień filtr albo szukaj inaczej.' : 'Skrzynka pusta. Nikt nie czeka na odpowiedź.')}>
          {data.rows.map((t) => (
            <button key={t.id} type="button" className={`tr wp13-tall ${t.id === open ? 'sel' : ''} ${t.status === 'open' ? '' : 'off'}`} aria-pressed={t.id === open} onClick={() => pick(t.id)}>
              <b>{t.who}{t.guest && <span className="by">bez konta</span>}</b>
              <span>{t.subject}{t.last && <span className="by wp13-line1">{t.last.byStaff && 'odpowiedź: '}{t.last.body}</span>}</span>
              <span data-l="Dotyczy">{contactCategoryMeta(t.category).label}</span>
              <span data-l="Stan"><Pill tone={THREAD_STATES[t.status]?.tone}>{THREAD_STATES[t.status]?.name ?? t.status}</Pill></span>
              <span data-l="Ostatnio">{ago(t.updatedAt, data.now)}</span>
            </button>
          ))}
        </Table>
        <Pager page={data.page} pages={data.pages} disabled={pending} onPage={(strona) => show({ strona })} />
      </div>
      <Side name="Rozmowa" open={open !== null} onClose={() => pick(null)}>
        {open ? <Talk key={open} id={open} now={data.now} isAdmin={isAdmin} /> : <p>Wybierz wiadomość z listy.</p>}
      </Side>
    </div>
  )
}
