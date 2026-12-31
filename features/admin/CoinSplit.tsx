'use client'

import type { AdminCoins, CoinSettingsJson } from '@/lib/apiTypes'
import { Note } from './parts'
import { useDraft } from './useDraft'

type Part = 'shopLeft' | 'rankLeft' | 'otherLeft'
type Split = Record<Part, number>

const PARTS: { id: Part; name: string; note: string }[] = [
  { id: 'shopLeft', name: 'Sklep', note: 'Tyle widać w sklepie jako „zostało”' },
  { id: 'rankLeft', name: 'Ranking miesiąca', note: 'Po jednej za pierwsze miejsce' },
  { id: 'otherLeft', name: 'Inne nagrody', note: 'Konkursy, pomoc, niespodzianki' },
]

const splitOf = ({ shopLeft, rankLeft, otherLeft }: CoinSettingsJson): Split => ({ shopLeft, rankLeft, otherLeft })
const sum = (s: Split) => s.shopLeft + s.rankLeft + s.otherLeft

/** Every coin of the edition and where it is, in the order of the bar. */
export function poolNow({ settings, handedOver, waiting }: AdminCoins, split: Split) {
  return [
    { cls: 'g1', name: 'Wydane', n: handedOver },
    { cls: 'g2', name: 'Do wydania', n: waiting },
    { cls: 'g3', name: 'Sklep', n: split.shopLeft },
    { cls: 'g4', name: 'Ranking miesiąca', n: split.rankLeft },
    { cls: 'g5', name: 'Inne nagrody', n: split.otherLeft },
    { cls: 'g6', name: 'Zapas', n: Math.max(0, settings.total - handedOver - waiting - sum(split)) },
  ]
}

/** What the free coins are for: the numbers of the draft while they are being changed. */
export function usePool(settings: CoinSettingsJson, onChange: (next: AdminCoins) => void) {
  const { draft, note, change } = useDraft<Split, AdminCoins>('/api/admin/coins', 'PATCH', onChange)
  const split = draft ?? splitOf(settings)
  return { split, note, change: (part: Part, by: number) => change({ ...split, [part]: split[part] + by }) }
}

/** Ile na co: the steppers of the pool. */
export function CoinSplit({ pool, spare }: { pool: ReturnType<typeof usePool>; spare: number }) {
  return (
    <section className="card">
      <h2 className="h2">Ile na co</h2>
      {PARTS.map(({ id, name, note }) => (
        <div key={id} className="line2">
          <span>{name}<small>{note}</small></span>
          <span className="stp2" role="group" aria-label={name}>
            <Step name={`Mniej: ${name}`} off={pool.split[id] < 1} onPress={() => pool.change(id, -1)}>-</Step>
            <b role="status">{pool.split[id]}</b>
            <Step name={`Więcej: ${name}`} off={spare < 1} onPress={() => pool.change(id, 1)}>+</Step>
          </span>
        </div>
      ))}
      <div className="line2"><span>Zapas<small>To, czego nie rozdzielisz powyżej</small></span><b>{spare}</b></div>
      <Note note={pool.note} />
    </section>
  )
}

/** Stays in the tab order at its limit, so holding a finger or a key on it does not lose the place. */
function Step({ name, off, onPress, children }: { name: string; off: boolean; onPress: () => void; children: string }) {
  return <button type="button" aria-label={name} aria-disabled={off || undefined} onClick={off ? undefined : onPress}>{children}</button>
}
