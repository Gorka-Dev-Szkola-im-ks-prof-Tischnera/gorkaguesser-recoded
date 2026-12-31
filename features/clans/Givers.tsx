'use client'

import Link from 'next/link'
import { useState } from 'react'
import { PlayerName } from '@/components/player'
import { money } from '@/components/redesign/Island'
import { Face } from '@/features/people/Face'
import { nick, profileOf } from '@/features/people/Person'
import type { Giver } from './types'

const FIRST = 5

/** The first five and the player themselves; everybody else on request. */
function useFew(all: Giver[]) {
  const [open, setOpen] = useState(false)
  const few = all.slice(0, FIRST)
  const me = all.find((g) => g.isMe)
  if (me && !few.includes(me)) few[FIRST - 1] = me
  const more = all.length > FIRST && <button type="button" className="lnk lt wp9-all" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Zwiń listę' : `Pokaż wszystkich (${all.length})`}</button>
  return { shown: open ? all : few, more, open }
}

/** Who gave the class most this season, with a bar next to the best. */
export function Givers({ people }: { people: Giver[] }) {
  const { shown, more } = useFew(people)
  const best = people[0]?.points ?? 1
  return (
    <>
      <div className="klrows">
        {shown.map((g) => (
          <Link key={g.id} href={profileOf(g)} className={`pzrow klc ${g.isMe ? 'me' : ''}`}>
            <i><span className="sr-only">Miejsce </span>{g.rank}</i><Face who={g} size={34} />
            <span className="gg-grow"><b><PlayerName name={nick(g)} nameEffect={g.cosmetics.nameEffect} fontName={g.cosmetics.fontName} /></b>{!g.stillMember && <small>zmienił klasę</small>}<span className="klbar"><u style={{ width: `${Math.max(2, (g.points / best) * 100)}%` }} /></span></span>
            <em>{money(g.points)}</em>
          </Link>
        ))}
      </div>
      {more}
    </>
  )
}

/** The same people on the paper of a look into the class. */
export function Pullers({ people }: { people: Giver[] }) {
  const { shown, more, open } = useFew(people)
  return (
    <>
      <div className={`kpvp ${open ? 'wp9-open' : ''}`}>
        {shown.map((g) => (
          <Link key={g.id} href={profileOf(g)} className={g.isMe ? 'wp9-mine' : undefined}>
            <Face who={g} size={34} />
            <span className="gg-grow"><b><PlayerName name={nick(g)} nameEffect={g.cosmetics.nameEffect} fontName={g.cosmetics.fontName} /></b>{!g.stillMember && <small>zmienił klasę</small>}</span>
            <em>{money(g.points)}</em>
          </Link>
        ))}
      </div>
      {more}
    </>
  )
}
