'use client'

import { useEffect, useState } from 'react'
import { ThingArt } from '@/components/ItemArt'
import { usePlayer } from '@/components/redesign/app/player'
import { say } from '@/components/redesign/app/say'
import { Btn, Sheet } from '@/components/redesign/ui'
import { sfx } from '@/lib/redesign/sfx'
import { call } from './api'
import type { Wish, WishList } from './useWishes'
import { Failed, Waiting } from './Waiting'
import { Price } from './Wishes'

/** Tiles drawn at once: the shop has a few hundred things, and many of them move. */
const PAGE = 24

/** Picks things of the shop for the wish list: tap to put one on it, tap again to take it off. */
export function WishPicker({ wishes, onClose }: { wishes: WishList; onClose: () => void }) {
  const player = usePlayer()
  const [shop, setShop] = useState<(Wish & { owned: boolean })[] | string | null>(null)
  const [text, setText] = useState('')
  const [pages, setPages] = useState(1)

  const load = () => call<{ items: (Wish & { owned: boolean })[] }>('GET', '/api/shop').then((answer) => setShop(answer.ok ? answer.data.items : answer.error))
  useEffect(() => {
    void load()
  }, [])

  const wanted = text.trim().toLocaleLowerCase('pl')
  const found = Array.isArray(shop) ? shop.filter((x) => !x.owned && x.name.toLocaleLowerCase('pl').includes(wanted)) : []
  const on = new Set(wishes.list?.map((x) => x.id))
  const toggle = (item: Wish) => {
    if (on.has(item.id)) return void wishes.remove(item)
    if (wishes.left <= 0) return say('Lista jest pełna. Zdejmij coś, żeby zrobić miejsce.', { bad: true, id: 'wishes' })
    sfx.play('stick')
    void wishes.add(item)
  }

  return (
    <Sheet name="Dodaj do listy życzeń" note="Kliknij rzecz, którą chcesz dostać" onClose={onClose} footer={<><small aria-live="polite">Zostało miejsc: {Math.max(0, wishes.left)}</small><Btn tone="y" onClick={onClose}>Gotowe</Btn></>}>
      <div className="setg">
        <span className="field wp6-field"><input type="search" value={text} placeholder="Szukaj po nazwie" aria-label="Szukaj w sklepie po nazwie" onChange={(e) => { setText(e.target.value); setPages(1) }} /></span>
      </div>
      <div className="setg">
        {shop === null && <Waiting name="Wczytuję sklep" rows={3} />}
        {typeof shop === 'string' && <Failed text={shop} onRetry={() => { setShop(null); void load() }} />}
        {Array.isArray(shop) && found.length === 0 && <p className="wp6-none">{wanted ? 'Nic takiego nie ma w sklepie.' : 'Masz już wszystko, co jest w sklepie.'}</p>}
        <div className="wp6-tiles">
          {found.slice(0, pages * PAGE).map((item) => (
            <button key={item.id} type="button" className={`ti wp6-tile ${on.has(item.id) ? 'on' : ''}`} aria-pressed={on.has(item.id)} onClick={() => toggle(item)}>
              <span aria-hidden className="peek"><ThingArt item={item} me={player} /></span>
              <span className="tn">{item.name}</span>
              <Price amount={item.price} currency={item.currency} />
              {on.has(item.id) && <i aria-hidden className="wp6-no">✓</i>}
            </button>
          ))}
        </div>
        {found.length > pages * PAGE && <Btn tone="c" small className="wp6-ink" wrap={{ alignSelf: 'center' }} onClick={() => setPages(pages + 1)}>Pokaż więcej</Btn>}
      </div>
    </Sheet>
  )
}
