'use client'

import { useRef } from 'react'
import { cn } from '@/lib/utils'
import { OWN_FILTERS, SHOP_TABS, SORTS, type OwnFilter, type ShopTabKey, type SortKey } from '@/features/shop/shopCatalog'

export const SHOP_PANEL_ID = 'gg-shop-panel'

/**
 * Type tabs: a sticky, sideways-scrolling row under the HUD. Arrow keys move
 * between tabs (the WAI-ARIA tabs pattern); each shows how many things of
 * that type are in the shop today.
 */
export function ShopTabs({
  value,
  counts,
  onChange,
}: {
  value: ShopTabKey
  counts: Partial<Record<ShopTabKey, number>>
  onChange: (key: ShopTabKey) => void
}) {
  const listRef = useRef<HTMLDivElement>(null)

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const i = SHOP_TABS.findIndex((t) => t.key === value)
    let next = -1
    if (e.key === 'ArrowRight') next = (i + 1) % SHOP_TABS.length
    else if (e.key === 'ArrowLeft') next = (i - 1 + SHOP_TABS.length) % SHOP_TABS.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = SHOP_TABS.length - 1
    if (next < 0) return
    e.preventDefault()
    onChange(SHOP_TABS[next].key)
    const btn = listRef.current?.querySelector<HTMLButtonElement>(`[data-tab="${SHOP_TABS[next].key}"]`)
    btn?.focus()
    btn?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  return (
    <div className="gg-shop-tabs">
      <div ref={listRef} className="gg-shop-tabs__row" role="tablist" aria-label="Rodzaje przedmiotów" onKeyDown={onKeyDown}>
        {SHOP_TABS.map((t) => {
          const active = t.key === value
          const count = counts[t.key]
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              id={`gg-shop-tab-${t.key}`}
              data-tab={t.key}
              aria-selected={active}
              aria-controls={SHOP_PANEL_ID}
              tabIndex={active ? 0 : -1}
              className={cn('gg-shop-tab', active && 'is-active')}
              onClick={() => onChange(t.key)}
            >
              {t.label}
              {count != null && count > 0 && <span className="gg-shop-tab__count">{count}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Owned filter, sort and search for the item tabs. Guests get no owned filter. */
export function ShopToolbar({
  guest,
  own,
  onOwn,
  sort,
  onSort,
  query,
  onQuery,
}: {
  guest: boolean
  own: OwnFilter
  onOwn: (f: OwnFilter) => void
  sort: SortKey
  onSort: (s: SortKey) => void
  query: string
  onQuery: (q: string) => void
}) {
  return (
    <div className="gg-shop-toolbar">
      {!guest && (
        <div className="gg-shop-seg" role="group" aria-label="Pokaż">
          {OWN_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={own === f.key}
              className={cn('gg-shop-seg__btn', own === f.key && 'is-on')}
              onClick={() => onOwn(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}
      <div className="gg-shop-toolbar__row">
        <label className="gg-shop-field gg-shop-field--sort">
          <span className="gg-shop-label">Sortuj</span>
          <select value={sort} onChange={(e) => onSort(e.target.value as SortKey)}>
            {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        <label className="gg-shop-field gg-shop-field--search">
          <span className="sr-only">Szukaj w sklepie</span>
          <input
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Szukaj…"
            autoComplete="off"
            enterKeyHint="search"
          />
        </label>
      </div>
    </div>
  )
}
