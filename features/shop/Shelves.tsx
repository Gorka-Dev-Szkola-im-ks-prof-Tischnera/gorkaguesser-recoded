'use client'

import { useMemo, useState, type ReactNode } from 'react'
import AdSlot from '@/components/ads/AdSlot'
import type { ItemArtMe } from '@/components/ItemArt'
import { Btn } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { BundleCard, ItemCard } from './ShopCard'
import { BUNDLES, bundleMatches, days, filtersOn, inCategory, matches, shelfOf, sortBundles, sortItems, type Category, type Filter, type SortId } from './shopCatalog'
import { TimeLeft } from './TimeLeft'
import type { Price, ShopBundle, ShopData, ShopItem, ShopSeason } from './types'
import { bundleKey, itemKey } from './useShop'

/** A name on black tape, one quiet fact, and the cards. */
function Shelf({ name, note, run, children, foot }: { name: string; note: ReactNode; run: number; children: ReactNode; foot?: ReactNode }) {
  return (
    <section aria-label={name}>
      <div className="sec"><span className="stks"><h2 className="tp">{name}</h2></span><small>{note}</small></div>
      <div className={`gg-grid ${run % 2 ? 'gb' : 'ga'}`}>{children}</div>
      {foot}
    </section>
  )
}

function seasonNote({ daysLeft, preview }: ShopSeason): string {
  const left = daysLeft == null ? 'Tylko w tym sezonie' : daysLeft > 1 ? `Znika za ${daysLeft} ${days(daysLeft)}` : daysLeft === 1 ? 'Znika jutro' : 'Ostatni dzień'
  return preview ? `${left} · podgląd` : left
}

/** What is left of the shop after the category and the filters, shelf by shelf. A shelf with nothing on it is not drawn. */
export function useShelves({ items, past, bundles, wished, category, filter, sort, done, live }: {
  items: readonly ShopItem[]
  past: readonly ShopItem[]
  bundles: readonly ShopBundle[]
  wished: ReadonlySet<number>
  category: Category
  filter: Filter
  sort: SortId
  done: ReadonlySet<number>
  live: string | undefined
}) {
  return useMemo(() => {
    const wanted = (item: ShopItem) => inCategory(category, item) && matches(item, filter, wished)
    const all = sortItems(items.filter(wanted), sort, done)
    const on = (shelf: ReturnType<typeof shelfOf>) => all.filter((item) => shelfOf(item, live) === shelf)
    const away = on('poza')
    // What comes back first is what one waits for.
    if (sort === 'polecane') away.sort((a, b) => Number(done.has(a.id)) - Number(done.has(b.id)) || (a.returnsInDays ?? Infinity) - (b.returnsInDays ?? Infinity) || 0)
    return {
      season: on('sezon'),
      today: on('dzis'),
      always: on('stala'),
      away,
      past: past.filter(wanted),
      bundles: !category.holds || category.id === BUNDLES ? sortBundles(bundles.filter((bundle) => bundleMatches(bundle, filter)), sort) : [],
    }
  }, [items, past, bundles, wished, category, filter, sort, done, live])
}

export type ShelvesOf = ReturnType<typeof useShelves>
export const countOf = (s: ShelvesOf) => s.season.length + s.today.length + s.always.length + s.away.length + s.past.length + s.bundles.length

export function Shelves({ shelves, data, category, filter, run, now, me, purse, chosen, top, onPick, onAll, onClear }: {
  shelves: ShelvesOf
  data: ShopData
  category: Category
  filter: Filter
  /** goes up whenever the cards should come in again */
  run: number
  now: number
  me: ItemArtMe
  purse: Price | null
  chosen: string | null
  /** what stands above the first shelf when the whole shop is on the screen */
  top: ReactNode
  onPick: (key: string, byKey: boolean) => void
  onAll: () => void
  onClear: () => void
}) {
  const { phone } = useLayout()
  const [everything, setEverything] = useState(false)
  const filtered = filtersOn(filter) > 0
  const whole = !category.holds && !filtered
  const live = data.season?.key
  const { season, today, always, away, past, bundles } = shelves

  const cards = (items: readonly ShopItem[]) => items.map((item, k) => (
    <ItemCard key={item.id} item={item} me={me} purse={purse} stats={data.userStats} resetAt={data.resetAt} live={live} on={chosen === itemKey(item.id)} k={k} onPick={onPick} />
  ))
  const clock = <TimeLeft until={data.resetAt} now={now} />

  const none = countOf(shelves) === 0
  const nothingToday = !season.length && !today.length && !always.length && !bundles.length
  // Two rows of what comes back next; the rest of the catalogue waits behind the button.
  const few = phone ? 4 : 8
  const shown = everything || filtered || away.length <= few + 2 ? away : away.slice(0, few)

  if (none && filtered) {
    return (
      <div className="empty">
        <span aria-hidden className="ic a-bag wp4-none" />
        <b>Nic tu nie pasuje</b>
        <p>Wpisz coś innego albo wyczyść filtry.</p>
        <Btn tone="y" small onClick={onClear}>Wyczyść filtry</Btn>
      </div>
    )
  }

  return (
    <>
      {whole && top}
      {season.length > 0 && data.season && <Shelf name={`Sezon: ${data.season.name}`} note={seasonNote(data.season)} run={run}>{cards(season)}</Shelf>}
      {today.length > 0 && (
        <Shelf name="Dziś w rotacji" note={<>Nowa za {clock}</>} run={run} foot={whole && <AdSlot placement="shop" hasContent={today.length > 0} />}>{cards(today)}</Shelf>
      )}
      {bundles.length > 0 && (
        <Shelf name="Zestawy" note="Kilka rzeczy taniej" run={run}>
          {bundles.map((bundle, k) => <BundleCard key={bundle.id} bundle={bundle} me={me} purse={purse} on={chosen === bundleKey(bundle.id)} k={k} onPick={onPick} />)}
        </Shelf>
      )}
      {always.length > 0 && <Shelf name="Stała oferta" note="Zawsze w sklepie" run={run}>{cards(always)}</Shelf>}
      {nothingToday && !filtered && (
        <div className="empty">
          <span aria-hidden className="ic a-bag wp4-none" />
          <b>Dzisiejsza półka jest pusta</b>
          <p>Nowa rotacja za {clock}.</p>
          {category.holds && <Btn tone="y" small wrap={{ marginTop: 8 }} onClick={onAll}>Pokaż wszystko</Btn>}
        </div>
      )}
      {away.length > 0 && (
        <Shelf
          name="Poza rotacją"
          note="Wrócą w następnych dniach"
          run={run}
          foot={shown.length < away.length && <p className="wp4-more"><Btn tone="c" small onClick={() => setEverything(true)}>Pokaż wszystkie ({away.length})</Btn></p>}
        >
          {cards(shown)}
        </Shelf>
      )}
      {past.length > 0 && <Shelf name="Z poprzednich sezonów" note="Już nie do kupienia" run={run}>{cards(past)}</Shelf>}
    </>
  )
}
