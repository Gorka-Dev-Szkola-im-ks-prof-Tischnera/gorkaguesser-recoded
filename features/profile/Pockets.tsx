'use client'

import { useEffect, useRef, useState } from 'react'
import { ThingArt } from '@/components/ItemArt'
import { usePlayer } from '@/components/redesign/app/player'
import { BtnLink, Section } from '@/components/redesign/ui'
import type { OwnItem, OwnProfileAnswer, ProfileItem } from '@/lib/profileSocialTypes'
import { prefersReducedMotion } from '@/lib/reducedMotion'
import { holds, POCKETS, seasonNote, type Pocket } from './pockets'

/** The six pockets of your own profile. What you pick from one is on the page above at once. */
export function Pockets({ me, onWear }: { me: OwnProfileAnswer; onWear: (pocket: Pocket, item: ProfileItem | null) => void }) {
  const player = usePlayer()
  const [open, setOpen] = useState<string | null>(null)
  const pocket = POCKETS.find((p) => p.category === open)

  return (
    <>
      <Section name="Ekwipunek" note="Kliknij kieszeń, żeby zmienić" />
      <div className="lo" role="group" aria-label="Kieszenie">
        {POCKETS.map((p) => {
          const item = me[p.worn]
          return (
            <button
              key={p.category}
              type="button"
              className={`pk2 ${item ? '' : 'bare'} ${open === p.category ? 'on' : ''}`}
              aria-expanded={open === p.category}
              data-escape={open === p.category || undefined}
              aria-label={`${holds(p, item)}. ${open === p.category ? 'Zamknij' : 'Otwórz'} kieszeń`}
              data-sfx="tab"
              onClick={() => setOpen(open === p.category ? null : p.category)}
            >
              <span className="bag" />
              <span className="peek">{item ? <ThingArt item={item} me={player} /> : <span className="plus">+</span>}</span>
              <span className="lab">{p.name}</span>
            </button>
          )
        })}
      </div>
      {pocket && <Tray key={pocket.category} pocket={pocket} me={me} onWear={onWear} onClose={() => setOpen(null)} />}
    </>
  )
}

function Tray({ pocket, me, onWear, onClose }: { pocket: Pocket; me: OwnProfileAnswer; onWear: (pocket: Pocket, item: ProfileItem | null) => void; onClose: () => void }) {
  const player = usePlayer()
  // The order is fixed when the pocket opens, worn things first: a tile must not jump away from under the finger that just tapped it.
  const [order] = useState(() => [...inPocket(me, pocket)].sort((a, b) => Number(b.isEquipped) - Number(a.isEquipped)).map((row) => row.itemId))
  const rows = inPocket(me, pocket).sort((a, b) => order.indexOf(a.itemId) - order.indexOf(b.itemId))
  const worn = me[pocket.worn]
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }, [])

  return (
    <div ref={box} className="tray wp6-tray" role="region" aria-label={pocket.many}>
      <div className="trayh">
        <b>{pocket.many}</b>
        <small>{rows.length} w plecaku</small>
        <button type="button" className="flr sm" aria-label="Zamknij kieszeń" data-sfx="tab" onClick={onClose} style={{ width: 40, height: 40 }}>X</button>
      </div>
      {rows.length > 0 ? (
        <div className="trayr">
          {rows.map(({ item }) => {
            const on = worn?.id === item.id
            const note = seasonNote(item, true)
            return (
              <button key={item.id} type="button" className={`ti ${on ? 'on' : ''}`} aria-pressed={on} aria-label={[item.name, note, on ? 'Założone, kliknij, żeby zdjąć' : 'Załóż'].filter(Boolean).join('. ')} title={note ?? undefined} onClick={() => onWear(pocket, on ? null : item)}>
                <span className="peek"><ThingArt item={item} me={player} /></span>
                <span className="tn">{item.name}</span>
                {note && <small className="wp6-got">{item.season?.name}</small>}
              </button>
            )
          })}
        </div>
      ) : (
        <div className="wp6-trayno">
          <p>Pusta kieszeń. Coś się znajdzie w sklepie, w skrzynce albo na karnecie.</p>
          <BtnLink tone="y" small href={`/shop?category=${pocket.category}`}>Do sklepu</BtnLink>
        </div>
      )}
    </div>
  )
}

const inPocket = (me: OwnProfileAnswer, pocket: Pocket): OwnItem[] => me.inventory.filter((row) => row.item.category === pocket.category && row.quantity > 0)
