'use client'

import { useState } from 'react'
import Link from 'next/link'
import { PlayerName } from '@/components/player/PlayerName'
import { UserAvatar } from '@/components/UserAvatar'
import { clockText } from './puzzleText'
import type { ScoreRow } from './puzzleTypes'

const BOARDS = [['friends', 'Znajomi', 'Nikt ze znajomych jeszcze nie grał'], ['today', 'Wszyscy', 'Nikt jeszcze nie skończył']] as const

/** Who has finished today's puzzle: the friends one plays against, or everybody. */
export function PuzzleScores({ friends, today }: { friends: ScoreRow[]; today: ScoreRow[] }) {
  const [board, setBoard] = useState<(typeof BOARDS)[number][0]>('friends')
  const rows = board === 'friends' ? friends : today
  return (
    <section className="pzsb" aria-label="Wyniki dzisiejszych puzzli">
      <div className="pzsbh">
        <span className="stks"><h2 className="tp">Wyniki dnia</h2></span>
        <div className="seg two" role="group" aria-label="Czyje wyniki">
          {BOARDS.map(([id, name]) => <button key={id} type="button" className={board === id ? 'on' : ''} aria-pressed={board === id} onClick={() => setBoard(id)}>{name}</button>)}
        </div>
      </div>
      {rows.length ? (
        <ul className="pzrows">
          {rows.map((row, k) => <Row key={row.username} row={row} place={k + 1} />)}
        </ul>
      ) : (
        <p className="pzsbe">{BOARDS.find(([id]) => id === board)?.[2]}</p>
      )}
    </section>
  )
}

/** One finished attempt, a link to the profile. */
function Row({ row, place }: { row: ScoreRow; place: number }) {
  const looks = row.cosmetics
  return (
    <li>
      <Link className={`pzrow ${row.isMe ? 'me' : ''}`} href={`/profile/${encodeURIComponent(row.username)}`}>
        <i>{place}</i>
        <UserAvatar avatarUrl={row.avatarUrl} username={row.username} size={34} frameEffect={looks?.frameEffect} className={looks?.frameEffect ? '' : 'wp10-ring'} />
        <span className="gg-grow">
          <b>{row.isMe ? 'Ty' : <PlayerName name={row.displayName} nameEffect={looks?.nameEffect} fontName={looks?.fontName} />}</b>
          <small>{clockText(row.totalMs)} · strzał {row.guessesUsed}</small>
        </span>
        {row.assembled && <span className="ic ic-puzzle pzdid" role="img" aria-label="Ułożył całe zdjęcie" />}
        <em>{row.bestScore}</em>
      </Link>
    </li>
  )
}
