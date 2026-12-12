'use client'

import { useId, useMemo, useState, type KeyboardEvent } from 'react'
import { searchPlaces, type PlaceHit, type SearchContext } from '@/features/explore/walkGraph'

/**
 * "Jak dojść do…": a search over every place the map knows (rooms an admin
 * described, the 360s by name and description, rooms the plan names, and
 * kinds such as "toaleta" or "schody", which route to the nearest one).
 *
 * A combobox: the list follows the typing, Up and Down move through it,
 * Enter picks, Escape clears (and then closes, where it can be closed).
 */

interface RouteSearchProps {
  ctx: SearchContext
  onPick: (hit: PlaceHit) => void
  /** Escape on an empty box. */
  onClose?: () => void
  placeholder: string
  label: string
  autoFocus?: boolean
  /** Over the 360 (dark glass) or on the page (paper). */
  tone?: 'page' | 'sphere'
  className?: string
}

const KIND_TAG: Record<PlaceHit['kind'], string> = {
  area: 'Sala',
  panorama: '360',
  room: 'Plan',
  nearest: 'Najbliższe',
}

export default function RouteSearch({
  ctx,
  onPick,
  onClose,
  placeholder,
  label,
  autoFocus = false,
  tone = 'page',
  className = '',
}: RouteSearchProps) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  /** The list belongs to the box: it hides when the focus leaves, so it never sits over the plan. */
  const [focused, setFocused] = useState(autoFocus)
  const listId = useId()
  const hits = useMemo(() => searchPlaces(query, ctx), [query, ctx])
  const current = Math.min(active, Math.max(0, hits.length - 1))
  const typed = query.trim().length >= 2

  function pick(hit: PlaceHit) {
    setQuery('')
    setActive(0)
    onPick(hit)
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' && hits.length > 0) {
      e.preventDefault()
      setActive((current + 1) % hits.length)
    } else if (e.key === 'ArrowUp' && hits.length > 0) {
      e.preventDefault()
      setActive((current - 1 + hits.length) % hits.length)
    } else if (e.key === 'Enter' && hits[current]) {
      e.preventDefault()
      pick(hits[current])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      if (query) setQuery('')
      else onClose?.()
    }
    // The sphere listens for arrows on the window; typing here is not a turn.
    e.stopPropagation()
  }

  const sphere = tone === 'sphere'

  return (
    <div className={`relative ${className}`}>
      <input
        value={query}
        onChange={(e) => { setQuery(e.target.value); setActive(0) }}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        aria-label={label}
        role="combobox"
        aria-expanded={focused && hits.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={focused && hits[current] ? `${listId}-${current}` : undefined}
        autoFocus={autoFocus}
        enterKeyHint="go"
        className={`min-h-11 w-full rounded-[4px] border-[3px] border-[var(--gg-edge)] px-3.5 py-2 font-ui text-[15px] outline-none focus:border-[var(--gg-pink)] ${
          sphere
            ? 'bg-[var(--gg-card)] text-[var(--gg-ink)] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.45)]'
            : 'bg-[var(--gg-card)] text-[var(--gg-ink)] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)]'
        }`}
      />
      {focused && (hits.length > 0 || typed) && (
        <div
          id={listId}
          role="listbox"
          aria-label="Wyniki"
          className="absolute inset-x-0 top-full z-40 mt-1 max-h-[min(60dvh,420px)] overflow-y-auto rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]"
        >
          {hits.length === 0 && (
            <p className="m-0 px-3 py-2.5 font-ui text-[13px] text-[var(--gg-muted)]">
              Nic tu nie pasuje. Spróbuj numeru sali albo słowa „toaleta”, „schody”, „sklepik”.
            </p>
          )}
          {hits.map((hit, i) => (
            <button
              key={hit.key}
              id={`${listId}-${i}`}
              type="button"
              role="option"
              aria-selected={i === current}
              tabIndex={-1}
              // Keep the focus in the box, so the tap is not a blur that hides the list first.
              onPointerDown={(e) => e.preventDefault()}
              onMouseDown={(e) => e.preventDefault()}
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(hit)}
              className={`flex min-h-11 w-full cursor-pointer items-center gap-2 border-0 border-b-2 border-dashed border-[var(--gg-rule)] px-3 py-1.5 text-left last:border-b-0 ${
                i === current ? 'bg-[var(--gg-paper)]' : 'bg-transparent'
              }`}
            >
              <span className="flex-none border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.5px] text-[#141118]">
                {KIND_TAG[hit.kind]}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-ui text-[14px] font-bold text-[var(--gg-ink)]">{hit.label}</span>
                <span className="truncate font-mono text-[11px] font-bold uppercase tracking-[0.5px] text-[var(--gg-muted)]">
                  {hit.detail}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
