'use client'

import { Choice } from '@/features/versus/Choice'
import { filtersOn, NO_FILTER, OWN_FILTERS, RARITIES, RARITY_NAME, SORTS, type Filter, type SortId } from './shopCatalog'

/** The sorting line. A short one lives above a category with a few things in it, the whole one among the tools. */
export function Sorting({ value, all, onPick }: { value: SortId; all: boolean; onPick: (sort: SortId) => void }) {
  const sorts = all ? SORTS : SORTS.filter((s, k) => k < 3 || s.id === value)
  return (
    <div className="wp4-srt">
      <small aria-hidden>Sortuj</small>
      <Choice cls="srt" label="Sortowanie" options={sorts.map((s) => ({ value: s.id, name: s.name }))} value={value} onPick={onPick} />
    </div>
  )
}

/** The sticker with the magnifying glass that unfolds the tools. */
export function ToolsButton({ open, count, onPress }: { open: boolean; count: number; onPress: () => void }) {
  return (
    <button type="button" className={`wp4-find ${open ? 'on' : ''}`} aria-expanded={open} aria-keyshortcuts="/" aria-label={count ? `Szukaj i filtruj, włączone filtry: ${count}` : 'Szukaj i filtruj'} data-sfx={open ? 'close' : 'open'} onClick={onPress}>
      <span aria-hidden className="wp4-lens" />
      {count > 0 && <i aria-hidden>{count}</i>}
    </button>
  )
}

const RARITY_OPTIONS = [{ value: '', name: 'Każda' }, ...RARITIES.map((r) => ({ value: r, name: RARITY_NAME[r] }))] as const

/** Search, what I have, how rare, in what order. All of it works at once, on what is already on the page. */
export function Tools({ filter, sort, guest, found, onFilter, onSort }: {
  filter: Filter
  sort: SortId
  /** a guest owns nothing, so there is nothing to ask about */
  guest: boolean
  /** how many things are left */
  found: number
  onFilter: (filter: Filter) => void
  onSort: (sort: SortId) => void
}) {
  const on = filtersOn(filter)
  return (
    <section className="wp4-tools" aria-label="Szukaj i filtruj">
      <div className="wp4-line">
        <label className="field">
          <span aria-hidden className="wp4-lens" />
          <input type="search" value={filter.text} placeholder="Nazwa albo opis" aria-label="Szukaj w sklepie" autoComplete="off" enterKeyHint="search" maxLength={40} autoFocus onChange={(e) => onFilter({ ...filter, text: e.target.value })} />
        </label>
        <p className="wp4-found" role="status">{on > 0 && `Znalezione: ${found}`}</p>
        {on > 0 && <button type="button" className="lnk" onClick={() => onFilter(NO_FILTER)}>Wyczyść filtry</button>}
      </div>
      {!guest && <Choice cls="seg wp4-seg" label="Co pokazać" options={OWN_FILTERS.map((f) => ({ value: f.id, name: f.name }))} value={filter.own} onPick={(own) => onFilter({ ...filter, own })} />}
      <Choice cls="seg wp4-seg wp4-rar" label="Rzadkość" options={RARITY_OPTIONS} value={filter.rarity ?? ''} onPick={(rarity) => onFilter({ ...filter, rarity: rarity || null })} />
      <Sorting all value={sort} onPick={onSort} />
    </section>
  )
}
