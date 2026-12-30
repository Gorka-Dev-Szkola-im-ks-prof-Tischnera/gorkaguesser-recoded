'use client'

import { useEffect, useRef } from 'react'
import { ThingArt, type ItemArtMe } from '@/components/ItemArt'
import { useLayout } from '@/components/redesign/useLayout'
import { prefersReducedMotion } from '@/lib/reducedMotion'
import { BUNDLES, CATEGORIES, things, type Category } from './shopCatalog'
import type { ShopItem } from './types'

export interface CategoryCount {
  count: number
  /** the thing drawn on the tile */
  first: ShopItem | null
}

/** Paper tiles, each with a real thing from its shelf and how many there are to buy today. */
export function Categories({ value, counts, me, onPick }: { value: Category; counts: Readonly<Record<string, CategoryCount>>; me: ItemArtMe; onPick: (category: Category) => void }) {
  const { phone } = useLayout()
  const row = useRef<HTMLDivElement>(null)

  // The strip on a phone is ten tiles long: the chosen one is brought to the middle of it.
  useEffect(() => {
    const strip = row.current
    const on = strip?.querySelector<HTMLElement>('.catw.on')
    if (!phone || !strip || !on) return
    strip.scrollTo({ left: on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }, [value.id, phone])

  return (
    <div className="cats" ref={row} role="group" aria-label="Kategorie">
      {CATEGORIES.map((category) => {
        const { count, first } = counts[category.id]
        const on = category.id === value.id
        return (
          <span key={category.id} className={`catw ${on ? 'on' : ''}`}>
            <button type="button" className="cat" aria-pressed={on} aria-label={`${category.name}, ${things(count)}`} data-sfx={on ? 'none' : 'tab'} onClick={() => onPick(category)}>
              <span aria-hidden className="cart">
                <span className="cz">{category.holds && first ? <ThingArt item={first} me={me} /> : <span className={`ic thing ${category.id === BUNDLES ? 'a-bag' : category.holds ? 'ic-question' : 'ic-cart'}`} />}</span>
              </span>
              <span aria-hidden className="cn"><b>{category.name}</b><small>{count} szt.</small></span>
            </button>
          </span>
        )
      })}
    </div>
  )
}
