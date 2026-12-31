'use client'

import { useState } from 'react'
import { ThingArt } from '@/components/ItemArt'
import { Btn, Section } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { count } from '@/features/people/words'
import type { PublicProfileAnswer } from '@/lib/profileSocialTypes'
import { seasonNote } from './pockets'

/** Two rows of it. The rest opens in place. */
const SHOWN = { phone: 6, computer: 12 }

/** What somebody has collected, the newest first, with what is on marked. */
export function Collection({ who }: { who: PublicProfileAnswer }) {
  const { phone } = useLayout()
  const [all, setAll] = useState(false)
  const things = who.ownedCosmetics
  const most = phone ? SHOWN.phone : SHOWN.computer
  if (things.length === 0) return null
  return (
    <section aria-label="Kolekcja">
      <Section name="Kolekcja" note={count(things.length, 'rzecz', 'rzeczy', 'rzeczy')} />
      <ul className="wp6-things" id="wp6-things">
        {(all ? things : things.slice(0, most)).map((item) => {
          const note = seasonNote(item, true)
          return (
            <li key={item.id} className={`ti ${item.isEquipped ? 'on' : ''}`} title={note ?? undefined}>
              <span aria-hidden className="peek"><ThingArt item={item} me={who} /></span>
              <span className="tn">{item.name}{item.isEquipped && <span className="sr-only">, założone</span>}</span>
              {note && <small className="wp6-got">{item.season?.name}</small>}
            </li>
          )
        })}
      </ul>
      {things.length > most && <p className="wp6-foot"><Btn tone="c" small aria-expanded={all} aria-controls="wp6-things" onClick={() => setAll(!all)}>{all ? 'Pokaż mniej' : `Pokaż wszystko: ${things.length}`}</Btn></p>}
    </section>
  )
}
