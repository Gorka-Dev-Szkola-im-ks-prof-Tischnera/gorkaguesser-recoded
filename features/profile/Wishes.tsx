'use client'

import type { ReactNode } from 'react'
import { ThingArt, type ItemArtMe } from '@/components/ItemArt'
import { usePlayer } from '@/components/redesign/app/player'
import { money } from '@/components/redesign/Island'
import { Btn, Section } from '@/components/redesign/ui'
import { seasonNote } from './pockets'
import { MAX_WISHES, type Wish, type WishList } from './useWishes'

export const Price = ({ amount, currency }: { amount: number; currency: string }) => (
  <span className="wp6-price"><span aria-hidden className={`ic ${currency === 'gems' ? 'ic-gem' : 'ic-coin'}`} />{money(amount)}<span className="sr-only">{currency === 'gems' ? ' gemów' : ' monet'}</span></span>
)

/** One thing on a wish list: what it is and what it costs, and below that what can be done about it. */
export function WishTile({ item, me, note, children }: { item: Wish; me: ItemArtMe | null; note?: string | null; children?: ReactNode }) {
  return (
    <li className={`wp6-wish r-${item.rarity}`}>
      <span aria-hidden className="peek"><ThingArt item={item} me={me} /></span>
      <b>{item.name}</b>
      {note ? <small>{note}</small> : <Price amount={item.price} currency={item.currency} />}
      {children}
    </li>
  )
}

/** Your own wish list. */
export function Wishes({ wishes, onPick }: { wishes: WishList; onPick: () => void }) {
  const player = usePlayer()
  const { list, error, left } = wishes
  return (
    <section aria-label="Lista życzeń">
      <Section name="Lista życzeń" note={list ? `${MAX_WISHES - left} / ${MAX_WISHES}` : undefined} />
      {list && list.length > 0 && (
        <ul className="wp6-wishes">
          {list.map((item) => (
            <WishTile key={item.id} item={item} me={player} note={seasonNote(item, false)}>
              <button type="button" className="wp6-x" aria-label={`Usuń z listy: ${item.name}`} onClick={() => void wishes.remove(item)}>X</button>
            </WishTile>
          ))}
        </ul>
      )}
      {list?.length === 0 && <p className="wp6-none wp6-in">Pusto. Wrzuć tu, co Ci się podoba, a znajomi będą wiedzieć, co Ci dać.</p>}
      {!list && error && <p className="wp6-none wp6-in">{error} <button type="button" className="lnk" onClick={() => void wishes.load()}>Spróbuj ponownie</button></p>}
      {list && left > 0 && <p className="wp6-foot"><Btn tone="c" small onClick={onPick}>Dodaj ze sklepu</Btn></p>}
    </section>
  )
}
