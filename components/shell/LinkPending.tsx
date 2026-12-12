'use client'

import { useLinkStatus } from 'next/link'
import { cn } from '@/lib/utils'

/**
 * Pending feedback for the `<Link>` it sits inside (it must be a descendant of
 * one: that is how `useLinkStatus` finds its link).
 *
 * Always rendered and toggled by `data-pending`, so it never shifts layout.
 * The CSS in shell.css waits ~120 ms before showing anything, so a prefetched
 * hop that lands at once never flashes it; under reduced motion that delay and
 * the motion collapse and the hint simply appears.
 *
 *   dock  a row of three dots bouncing under the tab icon
 *   tile  a hazard-tape band across the tile with "Wczytuję"
 */
export default function LinkPending({
  variant,
  className,
}: {
  variant: 'dock' | 'tile'
  className?: string
}) {
  const { pending } = useLinkStatus()

  if (variant === 'dock') {
    return (
      <span aria-hidden data-pending={pending || undefined} className={cn('gg-pend-dots', className)}>
        <i />
        <i />
        <i />
      </span>
    )
  }

  return (
    <span data-pending={pending || undefined} className={cn('gg-pend-tile', className)}>
      <span aria-hidden className="gg-pend-tape">
        <span className="font-display text-[15px] uppercase tracking-[2px] text-[#141118]">Wczytuję</span>
      </span>
      {pending && <span className="sr-only">Wczytywanie</span>}
    </span>
  )
}
