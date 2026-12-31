'use client'

import { useState } from 'react'
import type { AdminCoinOrder, AdminCoins, CoinOrderAction, CoinPickup } from '@/lib/apiTypes'
import { CopyButton } from './CopyButton'
import { Ask, Note, type NoteText } from './parts'
import { send } from './send'
import { useDo } from './useDo'
import { moment, monthName } from './when'
import { purse } from './words'

const PICKUP: Record<CoinPickup, string> = { long_break: 'Długa przerwa', before: 'Przed lekcjami', after: 'Po lekcjach', any: 'Obojętnie' }

/** The game writes the month a coin was won in into its note. */
const isMonth = ({ source, note }: AdminCoinOrder) => source === 'ranking' && /^\d{4}-\d{2}$/.test(note)

const FROM = { shop: 'Sklep', ranking: 'Ranking', contest: 'Konkurs', help: 'Pomoc', other: 'Inne' } as const
/** "Sklep", "Ranking, listopad" */
export const coinFrom = (order: AdminCoinOrder) => (isMonth(order) ? `Ranking, ${monthName(order.note)}` : FROM[order.source])

/** The number after the last one handed over; from the lowest free one again at the end. */
function nextSerial(orders: AdminCoinOrder[], total: number): number {
  const used = new Set(orders.filter((o) => o.status === 'done').map((o) => o.serial))
  const last = orders.reduce<AdminCoinOrder | null>((a, o) => (o.status === 'done' && (!a || (o.closedAt ?? '') > (a.closedAt ?? '')) ? o : a), null)
  const from = last?.serial ?? 0
  for (let k = 1; k <= total; k++) {
    const n = ((from + k - 1) % total) + 1
    if (!used.has(n)) return n
  }
  return from
}

/** One coin on its way to somebody: how to reach them, the number on its back, and calling it off. */
export function CoinOrder({ order, orders, total, now, said, onDone }: { order: AdminCoinOrder; orders: AdminCoinOrder[]; total: number; now: string; /** what the last change here did */ said: NoteText; onDone: (next: AdminCoins, note: NoteText) => void }) {
  const { busy, note, run } = useDo<CoinOrderAction['action']>()
  const [typed, setTyped] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const { user, status } = order
  const serial = typed ?? String(nextSerial(orders, total))
  const waits = status === 'new'
  const paid = purse(order.paid)
  const [back, wentBack] = paid ? ['Waluta wróci do gracza.', 'Waluta wróciła do gracza.'] : ['Moneta wróci do puli.', 'Moneta wróciła do puli.']

  const act = async (body: CoinOrderAction, done: string) => {
    const next = await run(body.action, () => send<AdminCoins>(`/api/admin/coins/${order.id}`, 'PATCH', body))
    if (!next) return
    setAsking(false)
    onDone(next, { text: done })
  }

  return (
    <>
      <h3>{user.username}</h3>
      <p>{user.className ? `klasa ${user.className}` : 'bez klasy'} · {coinFrom(order)} · {moment(order.createdAt, now)}</p>
      {order.discord && <Contact name="Discord" shown={order.discord} text={order.discord} />}
      {order.instagram && <Contact name="Instagram" shown={`@${order.instagram}`} text={order.instagram} />}
      {!order.discord && !order.instagram && <p className="wp13-gap">Bez kontaktu. Gracz dopisze go w sklepie, przy swojej monecie.</p>}
      <div className="kv">
        <span>Najłatwiej złapać</span><span>{PICKUP[order.pickup]}</span>
        <span>Zapłacone</span><span>{paid ? `${paid} z grania` : 'nic, to nagroda'}</span>
        {order.note && !isMonth(order) && <><span>Notatka</span><span>{order.note}</span></>}
        {order.closedAt && <><span>{status === 'done' ? 'Wydana' : 'Anulowana'}</span><span>{moment(order.closedAt, now)}{status === 'done' && `, numer ${order.serial}`}</span></>}
      </div>
      {waits && (
        <>
          <form className="grp" onSubmit={(e) => { e.preventDefault(); void act({ action: 'hand', serial: Number(serial) }, `#${serial} u ${user.username}. Gracz dostał powiadomienie.`) }}>
            <b>Numer z tyłu monety</b>
            <div className="row2">
              <input className="inp" type="number" inputMode="numeric" min={1} max={total} required style={{ width: 96 }} aria-label="Numer monety" value={serial} onChange={(e) => setTyped(e.target.value)} />
              <button type="submit" className="b" disabled={busy !== null}>Wydana do ręki</button>
            </div>
            <p className="wp13-gap">Pamiętaj o karteczce. Bez niej nie odbierze nagród w grze.</p>
          </form>
          <div className="grp">
            {asking
              ? <Ask text={<>Anulować zamówienie gracza {user.username}? {back}</>} yes="Tak, anuluj" no="Zostaw" busy={busy !== null} onYes={() => act({ action: 'cancel' }, `Zamówienie anulowane. ${wentBack} Gracz dostał powiadomienie.`)} onNo={() => setAsking(false)} />
              : <button type="button" className="b g" disabled={busy !== null} onClick={() => setAsking(true)}>Anuluj zamówienie</button>}
          </div>
        </>
      )}
      {status === 'done' && (
        <div className="grp">
          <button type="button" className="b g" disabled={busy !== null} onClick={() => act({ action: 'reopen' }, 'Wraca do „Do wydania”, a numer jest znowu wolny.')}>Jednak nie wydana</button>
        </div>
      )}
      <Note note={note ?? said} />
    </>
  )
}

function Contact({ name, shown, text }: { name: string; shown: string; text: string }) {
  return <div className="cop"><span><small>{name}</small><b>{shown}</b></span><CopyButton what={name} text={text} /></div>
}
