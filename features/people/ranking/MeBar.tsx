import Link from 'next/link'
import { openWhy, useGuestNick } from '@/components/redesign/app/guest'
import { usePlayer } from '@/components/redesign/app/player'
import type { LeaderboardPayload } from '@/app/(app)/leaderboard/leaderboardData'
import { Face } from '../Face'
import type { BoardKind, Column } from './boards'
import { gapText } from './words'

/**
 * Where the viewer stands and what the next place costs. It stays in sight while the list scrolls and leads to their row. Somebody who is
 * not on the board yet reads what puts them there.
 */
export function MeBar({ data, failed, kind, by, onFind }: { data: LeaderboardPayload | null; failed: boolean; kind: BoardKind; by: Column; onFind: () => void }) {
  const player = usePlayer()
  const { shown } = useGuestNick()
  if (!player)
    return (
      <button type="button" className="mebar" onClick={() => openWhy('rank')}>
        <b>#?</b><span aria-hidden className="ic j-ghost" style={{ width: 36, height: 38 }} />
        <span className="gg-grow">{shown}<small>Zaloguj się, żeby zająć miejsce</small></span>
      </button>
    )
  if (failed) return null
  const me = data?.callerEntry
  if (data && me)
    return (
      <button type="button" className="mebar" onClick={onFind}>
        <b>#{me.rank}</b><Face who={me} size={38} />
        <span className="gg-grow">Ty<small>{gapText(by, me, data.callerAbove)}</small></span>
      </button>
    )
  const rest = <><b>#?</b><Face who={player} size={38} /><span className="gg-grow">Ty<small>{!data ? 'Liczę miejsca…' : kind === 'past' ? 'Nie ma Cię na tej liście' : 'Zagraj raz, żeby wejść na listę'}</small></span></>
  return data && kind !== 'past' ? <Link href="/home" className="mebar">{rest}</Link> : <div className="mebar">{rest}</div>
}
