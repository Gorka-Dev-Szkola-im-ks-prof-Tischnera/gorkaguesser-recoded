'use client'

import { useCallback, useState, useSyncExternalStore } from 'react'
import { cn } from '@/lib/utils'

/**
 * Collapsing for the long item grids.
 *
 * A backpack with sixty cosmetics drew sixty cards in one go, and on a phone
 * that buried everything under it — the about box, the security section, the
 * wishlist — behind a very long scroll. These lists now render a preview and a
 * band you tap to open the rest.
 *
 * The preview is shorter on a phone than on a desktop on purpose: the same
 * grid that fits four or five cards per row on a laptop fits two on a phone,
 * so a fixed count would either waste the desktop or bury the phone again.
 */

/** True once the viewport matches. False while rendering on the server. */
function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/** Tailwind's `sm` breakpoint — where the item grids gain their extra columns. */
const WIDE = '(min-width: 640px)'

export interface CollapsedList<T> {
  /** The slice to render: the preview when collapsed, everything when open. */
  visible: T[]
  /** How many the preview is holding back. Zero when the list already fits. */
  hidden: number
  expanded: boolean
  toggle: () => void
}

/**
 * Cuts `items` down to a preview until the reader asks for the rest.
 *
 * `resetKey` collapses the list again whenever it changes — pass the active
 * tab or filter so switching categories does not drop the reader into an
 * already-expanded list they never opened.
 */
export function useCollapsedList<T>(
  items: T[],
  { mobile, desktop, resetKey }: { mobile: number; desktop: number; resetKey?: unknown },
): CollapsedList<T> {
  const limit = useMediaQuery(WIDE) ? desktop : mobile
  const [state, setState] = useState({ expanded: false, key: resetKey })

  // Adjusting state during render rather than in an effect: the collapsed list
  // is painted straight away, with no frame of the previous tab's expansion.
  if (state.key !== resetKey) setState({ expanded: false, key: resetKey })
  const expanded = state.key === resetKey && state.expanded

  const hidden = Math.max(items.length - limit, 0)
  return {
    visible: expanded || hidden === 0 ? items : items.slice(0, limit),
    hidden,
    expanded,
    toggle: () => setState((s) => ({ ...s, expanded: !s.expanded })),
  }
}

/**
 * The band under a collapsed list. Full width and finger-sized, because on a
 * phone it is the only way to reach the rest of the grid.
 */
export function GGShowMore({
  expanded,
  hidden,
  onToggle,
  label = 'Pokaż więcej',
  collapseLabel = 'Zwiń',
  controls,
  className,
}: {
  expanded: boolean
  /** How many items the preview is hiding — shown on the button. */
  hidden: number
  onToggle: () => void
  label?: string
  collapseLabel?: string
  /** id of the list this button opens, for screen readers. */
  controls?: string
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      aria-controls={controls}
      className={cn(
        'flex w-full cursor-pointer items-center justify-center gap-2',
        'border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3 py-3',
        'font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)]',
        'transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]',
        className,
      )}
    >
      {expanded ? collapseLabel : `${label} (+${hidden})`}
      <span
        aria-hidden
        className={cn('text-[13px] leading-none transition-transform duration-150', expanded && 'rotate-180')}
      >
        ▾
      </span>
    </button>
  )
}
