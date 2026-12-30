'use client'

import { useState } from 'react'
import type { PanelCosmetic } from './load/cosmetics'
import { Field, Note } from './parts'
import { send } from './send'
import { useDo } from './useDo'
import { fromLocalInput, moment } from './when'
import { price } from './words'

/** app/api/admin/cosmetics/[id]/sale takes no more. */
const MOST = 90

/** A lower price until a day. It is stored at once, apart from the rest of the form. */
export function CosmeticSale({ item, now }: { item: PanelCosmetic; now: string }) {
  const { busy, note, run } = useDo<'set' | 'end'>()
  const [percent, setPercent] = useState('20')
  const [until, setUntil] = useState('')
  const url = `/api/admin/cosmetics/${item.id}/sale`

  const part = Number(percent)
  const endsAt = fromLocalInput(until)
  const problem = !(part >= 1 && part <= MOST) ? `Przecena to od 1 do ${MOST}%` : !endsAt ? 'Wybierz, do kiedy' : endsAt <= now ? 'Ten dzień już minął' : null

  if (item.sale) {
    return (
      <div className="grp">
        <b>Przecena</b>
        <div className="row2">
          <span>Taniej o {item.sale.percent}%{item.sale.endsAt && `, do ${moment(item.sale.endsAt, now)}`}. Kosztuje {price(Math.round(item.price * (1 - item.sale.percent / 100)), item.currency)}.</span>
          <button type="button" className="b g s" disabled={busy !== null} onClick={() => run('end', () => send(url, 'DELETE'), 'Przecena zakończona.')}>Zakończ przecenę</button>
        </div>
        <Note note={note} />
      </div>
    )
  }
  return (
    <form className="grp" onSubmit={(e) => { e.preventDefault(); if (!problem) void run('set', () => send(url, 'POST', { salePercent: part, saleEndsAt: endsAt }), 'Przecena ustawiona.') }}>
      <b>Przecena</b>
      <div className="wp13-line">
        <Field name="O ile procent"><input className="inp" type="text" inputMode="numeric" value={percent} maxLength={2} onChange={(e) => setPercent(e.target.value.replace(/\D/g, ''))} /></Field>
        <Field name="Do kiedy"><input className="inp" type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} /></Field>
        <button type="submit" className="b g" disabled={problem !== null || busy !== null}>Przeceń</button>
        {problem && until && <small className="wp13-quiet">{problem}</small>}
      </div>
      <Note note={note} />
    </form>
  )
}
