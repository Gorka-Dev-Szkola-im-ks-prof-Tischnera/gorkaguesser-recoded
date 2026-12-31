import Link from 'next/link'
import { money } from '@/components/redesign/Island'
import type { MonthInfo } from '@/lib/apiTypes'
import { many } from '../words'
import { Face } from '../Face'

/** Only while the first place really gets one (`month.prize`). Leads to the coin in the shop. */
export function MonthPrize({ month }: { month: MonthInfo }) {
  const n = month.daysLeft
  const left = n > 1 ? `${many(n, 'został', 'zostały', 'zostało')} ${n} dni` : 'ostatni dzień'
  return (
    <div className="rww rpz">
      <Link className="rprize" href="/shop?moneta=1">
        <span aria-hidden className="ic j-gcoin" />
        <span className="gg-grow"><b>Pierwsze miejsce dostaje GorkaCoina</b><small>Prawdziwą, do ręki w szkole · {left}</small></span>
      </Link>
    </div>
  )
}

/** Who was first the month before. */
export function LastWinner({ last }: { last: NonNullable<MonthInfo['last']> }) {
  return (
    <div className="rww wp9-last">
      <Link className="rw" href={`/profile/${encodeURIComponent(last.username)}`}>
        <span aria-hidden className="ic wp9-medal" />
        <span className="gg-grow"><small>{last.name}: 1. miejsce</small><b className="cut1" style={{ display: 'block' }}>{last.displayName || last.username}</b></span>
        <Face who={last} size={34} />
        <span className="val">{money(last.points)} pkt</span>
      </Link>
    </div>
  )
}
