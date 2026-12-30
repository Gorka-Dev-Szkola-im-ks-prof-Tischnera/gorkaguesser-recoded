'use client'

import { useState } from 'react'
import { utcDayKey } from '@/lib/dayUtils'
import { day } from './when'
import { count } from './words'

const DAYS = 30

export interface DayCount {
  /** a UTC day, "2026-12-30" */
  date: string
  count: number
}

/** The last thirty days, today last. The server leaves out the days on which nothing happened. */
function fill(rows: DayCount[], now: string): DayCount[] {
  const known = new Map(rows.map((r) => [r.date, r.count]))
  return Array.from({ length: DAYS }, (_, k) => {
    const date = utcDayKey(new Date(Date.parse(now) - (DAYS - 1 - k) * 86_400_000))
    return { date, count: known.get(date) ?? 0 }
  })
}

/** One number a day for a month. Pointing at a bar reads it out below, and the list under it has them all. */
export function Days({ name, note, rows, now, total }: { name: string; note?: string; rows: DayCount[]; now: string; /** what the sum of all days is, when a sum makes sense */ total?: (sum: number) => string }) {
  const [at, setAt] = useState<number | null>(null)
  const days = fill(rows, now)
  const best = days.reduce((a, b) => (b.count > a.count ? b : a))
  const label = (d: DayCount) => day(`${d.date}T12:00:00Z`, now)
  const sum = days.reduce((s, d) => s + d.count, 0)
  const said = [total?.(sum), best.count > 0 && `najwięcej ${label(best)}: ${count(best.count)}`].filter(Boolean).join(', ')
  return (
    <section className="card">
      <h2 className="h2">{name}</h2>
      {note && <small>{note}</small>}
      {sum ? (
        <>
          <div className="wp13-days" role="img" aria-label={`${name}: ${said}`} onPointerLeave={() => setAt(null)}>
            {days.map((d, k) => <span key={d.date} className={k === at ? 'on' : ''} onPointerEnter={() => setAt(k)}><i style={{ height: `${(d.count / best.count) * 100}%` }} /></span>)}
          </div>
          <div className="wp13-axis" aria-hidden="true"><span>{label(days[0])}</span><span>{label(days[days.length - 1])}</span></div>
          <p className="wp13-read">{at === null ? said : <><b>{count(days[at].count)}</b> {label(days[at])}</>}</p>
          <details>
            <summary>Dzień po dniu</summary>
            <div className="kv wp13-list">{days.toReversed().flatMap((d) => [<span key={d.date}>{label(d)}</span>, <span key={`${d.date}=`}>{count(d.count)}</span>])}</div>
          </details>
        </>
      ) : <p className="empty2">Przez ostatni miesiąc nic.</p>}
    </section>
  )
}
