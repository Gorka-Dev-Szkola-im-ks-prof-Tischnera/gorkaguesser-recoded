'use client'

import { useState } from 'react'
import type { AdminCoinOrder, AdminCoins } from '@/lib/apiTypes'
import { CoinGift } from './CoinGift'
import { coinFrom, CoinOrder } from './CoinOrder'
import { CoinSplit, poolNow, usePool } from './CoinSplit'
import type { CoinsData } from './load/coins'
import { Note, Pill, Segs, Side, Switch, Table, type NoteText } from './parts'
import { send } from './send'
import { useDo } from './useDo'
import { moment } from './when'
import { count, many } from './words'

type Filter = 'new' | 'done' | 'all'

const HEAD = ['Dla kogo', 'Klasa', 'Skąd', 'Kontakt', 'Kiedy', 'Status']
const EMPTY: Record<Filter, string> = {
  new: 'Nikt teraz nie czeka na monetę.',
  done: 'Żadna moneta nie wyszła jeszcze do ludzi.',
  all: 'Nikt jeszcze nie zamówił monety.',
}

const contact = (order: AdminCoinOrder) => [order.discord && `DC: ${order.discord}`, order.instagram && `IG: @${order.instagram}`].filter(Boolean).join(' · ') || 'brak'

function Status({ order }: { order: AdminCoinOrder }) {
  if (order.status === 'new') return <Pill tone="w2">Do wydania</Pill>
  return order.status === 'done' ? <Pill tone="ok">Wydana, #{order.serial}</Pill> : <Pill>Anulowana</Pill>
}

/** Monety: the hundred real GorkaCoins, who waits for one, and how the rest is shared out. */
export function CoinsTab({ data }: { data: CoinsData }) {
  // Every change answers with the whole tab, so it shows at once; the page's own data follows and takes over again.
  const [answer, setAnswer] = useState<{ after: CoinsData; coins: AdminCoins } | null>(null)
  const coins = answer?.after === data ? answer.coins : data.coins
  const put = (next: AdminCoins) => setAnswer({ after: data, coins: next })

  const [filter, setFilter] = useState<Filter>('new')
  const [picked, setPicked] = useState<number | null>(null)
  const [said, setSaid] = useState<{ id: number; note: NoteText } | null>(null)
  const pool = usePool(coins.settings, put)

  const shown = coins.orders.filter((o) => filter === 'all' || o.status === filter)
  const order = shown.find((o) => o.id === picked) ?? shown[0]
  const parts = poolNow(coins, pool.split)

  const look = (id: number | null) => {
    setPicked(id)
    setSaid(null)
  }

  return (
    <>
      <section className="card">
        <h2 className="h2">{many(coins.settings.total, 'moneta', 'monety', 'monet')}, każda policzona</h2>
        <div className="pool" role="img" aria-label={parts.map((p) => `${p.name}: ${p.n}`).join(', ')}>
          {parts.map((p) => p.n > 0 && <i key={p.cls} className={p.cls} style={{ flex: `${p.n} 0 0` }}>{p.n}</i>)}
        </div>
        <div className="lgd">{parts.map((p) => <span key={p.cls}><i className={p.cls} />{p.name}<b>{p.n}</b></span>)}</div>
      </section>

      <div className="cols wp13-coins">
        <div>
          <div className="bar2">
            <Segs name="Filtr" value={filter} items={[{ id: 'new', name: `Do wydania (${coins.waiting})` }, { id: 'done', name: 'Wydane' }, { id: 'all', name: 'Wszystkie' }]} onPick={(id) => { setFilter(id); look(null) }} />
          </div>
          <Table cols="1.3fr .6fr 1fr 1.5fr 1fr 1fr" head={HEAD} empty={!shown.length && EMPTY[filter]}>
            {shown.map((o) => (
              <button key={o.id} type="button" className={`tr ${o.id === order?.id ? 'sel' : ''} ${o.status === 'cancelled' ? 'off' : ''}`} aria-pressed={o.id === order?.id} onClick={() => look(o.id)}>
                <b>{o.user.username}</b>
                <span data-l="Klasa">{o.user.className ?? 'brak'}</span>
                <span data-l="Skąd">{coinFrom(o)}</span>
                <span data-l="Kontakt">{contact(o)}</span>
                <span data-l="Kiedy">{moment(o.createdAt, data.now)}</span>
                <span><Status order={o} /></span>
              </button>
            ))}
          </Table>
          <div className="two">
            <CoinSplit pool={pool} spare={parts[5].n} />
            <MonthPrize coins={coins} month={data.month} onChange={put} />
          </div>
        </div>
        <div className="wp13-aside">
          <Side name={order ? `Zamówienie: ${order.user.username}` : 'Zamówienie'} open={picked !== null && !!order} onClose={() => look(null)}>
            {order ? (
              <CoinOrder
                key={order.id}
                order={order}
                orders={coins.orders}
                total={coins.settings.total}
                now={data.now}
                said={said?.id === order.id ? said.note : null}
                onDone={(next, note) => {
                  put(next)
                  setFilter('all')
                  setPicked(order.id)
                  setSaid({ id: order.id, note })
                }}
              />
            ) : <p>Kiedy ktoś zamówi monetę, tu będzie widać, jak go złapać.</p>}
          </Side>
          <CoinGift
            coins={coins}
            onDone={(next) => {
              put(next)
              setFilter('new')
              setPicked(null)
            }}
          />
        </div>
      </div>
    </>
  )
}

/** Who is first this month, and whether the game gives them a coin by itself. */
function MonthPrize({ coins, month, onChange }: { coins: AdminCoins; month: CoinsData['month']; onChange: (next: AdminCoins) => void }) {
  const { busy, note, run } = useDo<'autoRanking' | 'onePerPerson'>()
  const { settings } = coins
  const { leader, daysLeft } = month
  const flip = async (what: 'autoRanking' | 'onePerPerson', on: boolean) => {
    const next = await run(what, () => send<AdminCoins>('/api/admin/coins', 'PATCH', { [what]: on }))
    if (next) onChange(next)
  }
  const ends = daysLeft > 1 ? `koniec za ${many(daysLeft, 'dzień', 'dni', 'dni')}` : 'koniec dziś'
  return (
    <section className="card">
      <h2 className="h2">Ranking miesiąca</h2>
      <div className="line2"><span>{leader ? `Prowadzi ${leader.username}` : 'Nikt jeszcze nie zagrał'}<small>{leader ? `${count(leader.points)} pkt w tym miesiącu · ${ends}` : ends}</small></span></div>
      <div className="line2">
        <span>Dodaj zwycięzcę sam<small>{settings.autoRanking && settings.rankLeft < 1 ? 'Pula „Ranking miesiąca” jest pusta, więc nikt nic nie dostanie' : 'Po północy ostatniego dnia trafi do „Do wydania”'}</small></span>
        <Switch name="Dodaj zwycięzcę sam" on={settings.autoRanking} disabled={busy !== null} onFlip={(on) => flip('autoRanking', on)} />
      </div>
      <div className="line2">
        <span>Jedna na osobę<small>Zwycięzca, który już ma monetę, drugiej nie dostanie, a ta zostaje w puli</small></span>
        <Switch name="Jedna na osobę" on={settings.onePerPerson} disabled={busy !== null} onFlip={(on) => flip('onePerPerson', on)} />
      </div>
      <Note note={note} />
    </section>
  )
}
