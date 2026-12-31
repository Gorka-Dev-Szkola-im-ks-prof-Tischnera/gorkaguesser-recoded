'use client'

import type { CSSProperties } from 'react'
import { money } from '@/components/redesign/Island'
import { useCountUp } from '@/components/redesign/useCountUp'

export interface Earned {
  name: string
  icon: string
  amount: number
  /** the number's colour, gold when left out */
  colour?: string
  /** where a part of it came from: "+77 z boosta ×2" */
  note?: string
  /** what it led to: "Poziom 41!" */
  up?: string
}

function Tile({ name, icon, amount, colour, note, up }: Earned) {
  const { shown } = useCountUp(amount)
  return (
    <li className="lt" style={colour ? ({ '--lc': colour } as CSSProperties) : undefined}>
      <span aria-hidden className={`ic ${icon}`} />
      <b>+{money(shown)}</b>
      <small>{name}</small>
      {note && <small className="wp2-note">{note}</small>}
      {up && <span className="wp2-up">{up}</span>}
    </li>
  )
}

/** What a game paid, one thing next to the other. */
export function Loot({ things }: { things: Earned[] }) {
  return <ul className="loot wp2-loot" aria-label="Nagrody">{things.map((t) => <Tile key={t.name} {...t} />)}</ul>
}
