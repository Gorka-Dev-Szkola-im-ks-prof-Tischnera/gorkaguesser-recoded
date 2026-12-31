'use client'

import { useState } from 'react'
import { ThingArt } from '@/components/ItemArt'
import { usePlayer } from '@/components/redesign/app/player'
import { Btn, Section } from '@/components/redesign/ui'
import type { SeasonCard, SeasonCardItem } from '@/lib/apiTypes'

/** So many before "Pokaż więcej": what follows on the page stays near. */
const SHOWN = 6

/** Whether it is the player's, and whether it still can be. */
function stateOf(item: SeasonCardItem, live: boolean): { icon: string; text: string } {
  if (item.owned) return { icon: 'ic-check', text: 'Twoje na zawsze' }
  if (item.gone) return { icon: 'a-lock', text: 'Niedostępne' }
  return { icon: live ? 'ic-star' : 'ic-cart', text: live ? 'Do zdobycia' : 'Dalej w sklepie' }
}

/** The season's own things. What the player has stays theirs; the shop does not sell the rest again. */
export function SeasonItems({ season: s }: { season: SeasonCard }) {
  const me = usePlayer()
  const [all, setAll] = useState(false)
  const rest = s.items.length - SHOWN
  return (
    <section aria-label={`Rzeczy z sezonu: ${s.name}`}>
      <Section name="Rzeczy z sezonu" note={s.live ? 'Po sezonie znikają ze sklepu' : 'Nie wracają do sklepu'} />
      {s.items.length ? (
        <div className="gg-grid wp5-items">
          {(all ? s.items : s.items.slice(0, SHOWN)).map((item) => {
            const { icon, text } = stateOf(item, s.live)
            return (
              <div key={item.id} className={`itw r-${item.rarity} ${item.gone && !item.owned ? 'gone' : ''}`}>
                <div className="it">
                  <span aria-hidden className="art"><ThingArt item={item} me={me} /></span>
                  <span className="nm">{item.name}</span>
                  <span className="pr mine"><span aria-hidden className={`ic ${icon}`} style={{ width: 20, height: 20 }} /><b>{text}</b></span>
                </div>
                <span className="flag old">{item.owned ? `Zdobyto · ${s.name}` : s.name}</span>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="empty"><b>Bez własnych rzeczy</b><p>Ten sezon nie miał ramek, tytułów ani motywów tylko dla siebie.</p></div>
      )}
      {rest > 0 && <div className="wp5-more"><Btn tone="c" small aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Pokaż mniej' : `Pokaż więcej (${rest})`}</Btn></div>}
    </section>
  )
}
