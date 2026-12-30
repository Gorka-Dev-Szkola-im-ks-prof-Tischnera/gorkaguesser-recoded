import Link from 'next/link'
import { money } from '@/components/redesign/Island'
import { PlayerName, PlayerTag } from '@/components/player'
import type { LeaderboardEntry } from '@/app/(app)/leaderboard/leaderboardData'
import { Face } from '../Face'
import { Staff } from '../Staff'
import type { Column } from './boards'

/** What a number is, for somebody who cannot see the heading over it. */
const Says = ({ column }: { column: Column }) => <span className="sr-only">{column.name}: </span>

/** The one number a board is sorted by: "Poz. 73", "912 340". */
export const MainValue = ({ by, entry }: { by: Column; entry: LeaderboardEntry }) => (by.id === 'level' ? `Poz. ${entry.level}` : <><Says column={by} />{money(by.value(entry))}</>)

/** One place on the board, all of it a link to the profile. A phone shows the number the board is sorted by, a computer the whole row of the table. */
export function RankRow({ entry, columns, by, me, phone, order }: { entry: LeaderboardEntry; columns: Column[]; by: Column; me: boolean; phone: boolean; order: number }) {
  return (
    <li className="rww" style={{ animationDelay: `${Math.min(order, 10) * 35}ms` }}>
      <Link href={`/profile/${encodeURIComponent(entry.username)}`} className={`rw ${me ? 'mine' : ''}`} data-me={me || undefined}>
        <span className="rk"><span className="sr-only">Miejsce </span>{entry.rank}</span>
        <Face who={entry} ground />
        <span className="gg-grow">
          <span className="wp9-nick">
            <b><PlayerName name={entry.displayName} nameEffect={entry.cosmetics.nameEffect} fontName={entry.cosmetics.fontName} /></b>
            {me && <i className="wp9-you">Ty</i>}
            <Staff who={entry} />
          </span>
          <PlayerTag title={entry.cosmetics.title} />
        </span>
        {phone ? <span className="val"><MainValue by={by} entry={entry} /></span> : columns.map((c) => <span key={c.id} className={`num ${c.id === by.id ? 'on' : ''}`}><Says column={c} />{money(c.value(entry))}</span>)}
      </Link>
    </li>
  )
}

/** The same strips of paper, still blank, while a board is on its way. */
export function BlankRows({ from = 4 }: { from?: number }) {
  return (
    <div className="rlist wp9-blank" role="status" aria-label="Wczytuję ranking">
      {Array.from({ length: 7 }, (_, k) => (
        <div key={k} aria-hidden className="rww"><div className="rw"><span className="rk">{from + k}</span><span className="rav" /><span className="gg-grow"><i /><i /></span></div></div>
      ))}
    </div>
  )
}
