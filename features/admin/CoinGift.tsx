'use client'

import { useState } from 'react'
import type { AdminCoins, CoinGiftInput } from '@/lib/apiTypes'
import { Note } from './parts'
import { send } from './send'
import { useDo } from './useDo'

const FOR: { id: CoinGiftInput['source']; name: string }[] = [
  { id: 'ranking', name: 'Ranking' }, { id: 'contest', name: 'Konkurs' }, { id: 'help', name: 'Pomoc' }, { id: 'other', name: 'Inne' },
]

/** A coin for somebody who did not buy it. */
export function CoinGift({ coins, onDone }: { coins: AdminCoins; onDone: (next: AdminCoins) => void }) {
  const { busy, note, setNote, run } = useDo<'give'>()
  const [nick, setNick] = useState('')
  const [source, setSource] = useState<CoinGiftInput['source']>('ranking')
  const [why, setWhy] = useState('')
  const name = nick.trim().replace(/^@/, '')
  const { settings } = coins

  const has = settings.onePerPerson && coins.orders.some((o) => o.status !== 'cancelled' && o.user.username.toLowerCase() === name.toLowerCase())
  const left = source === 'ranking' ? settings.rankLeft : settings.otherLeft
  const hint = !name ? 'Wpisz nick' : has ? 'Ma już monetę' : left < 1 ? `Pusta pula: ${source === 'ranking' ? 'ranking' : 'inne nagrody'}` : `Zejdzie z puli: ${source === 'ranking' ? 'ranking miesiąca' : 'inne nagrody'}`

  const give = async () => {
    const next = await run('give', () => send<AdminCoins>('/api/admin/coins', 'POST', { username: name, source, ...(why.trim() && { note: why.trim() }) } satisfies CoinGiftInput), 'Dodane do wydania. Gracz dostał powiadomienie.')
    if (!next) return
    setNick('')
    setWhy('')
    onDone(next)
  }

  return (
    <form className="panel wp13-below" aria-labelledby="wp13-gift" onSubmit={(e) => { e.preventDefault(); void give() }}>
      <h3 id="wp13-gift">Daj komuś monetę</h3>
      <p>Za konkurs, pomoc przy grze albo cokolwiek innego.</p>
      <label className="grp wp13-label"><b>Nick</b><input className="inp wp13-full" type="text" value={nick} maxLength={60} placeholder="np. natka" autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={(e) => { setNote(null); setNick(e.target.value) }} /></label>
      <div className="grp" role="group" aria-label="Za co">
        <b>Za co</b>
        <div className="row2">
          {FOR.map((x) => <button key={x.id} type="button" className={`b s ${x.id === source ? '' : 'g'}`} aria-pressed={x.id === source} onClick={() => setSource(x.id)}>{x.name}</button>)}
        </div>
        <input className="inp wp13-full wp13-gap" type="text" value={why} maxLength={200} aria-label="Notatka, widzi ją tylko admin" placeholder="Notatka dla siebie, jeśli chcesz" onChange={(e) => setWhy(e.target.value)} />
      </div>
      <div className="grp row2">
        <button type="submit" className="b" disabled={busy !== null || !name || has || left < 1}>Dodaj do wydania</button>
        <span className="wp13-quiet">{hint}</span>
      </div>
      <Note note={note} />
    </form>
  )
}
