import { BADGES, topBadges } from '@/lib/badges'
import { BadgeArt } from './BadgeArt'

/**
 * A compact row of a player's badges: one per family (the top step of each
 * ladder), most prestigious first, at most `max`, then "+N" for the rest.
 * For list rows and PlayerChip; the profile uses BadgeShelf.
 *
 * Hover or long-press shows each badge's name (the `title`); the row reads
 * to a screen reader as "Odznaki: A, B, C".
 *
 * No hooks, no 'use client': renders on the server too.
 */
export function BadgeRow({
  ids,
  max = 3,
  size = 18,
  className,
}: {
  ids: readonly string[] | null | undefined
  max?: number
  size?: number
  className?: string
}) {
  if (!ids || ids.length === 0) return null
  const shown = topBadges(ids, max)
  if (shown.length === 0) return null
  const families = new Set(topBadges(ids, 99).map((id) => BADGES[id].family))
  const more = families.size - shown.length
  const names = shown.map((id) => BADGES[id].name)
  return (
    <span
      role="img"
      aria-label={`Odznaki: ${names.join(', ')}${more > 0 ? ` i ${more} więcej` : ''}`}
      className={`inline-flex flex-none items-center gap-0.5 ${className ?? ''}`}
    >
      {shown.map((id) => (
        <span key={id} title={BADGES[id].name} className="inline-flex flex-none">
          <BadgeArt id={id} size={size} />
        </span>
      ))}
      {more > 0 && (
        <span aria-hidden className="ml-0.5 font-mono text-[11px] font-bold leading-none tracking-[0.5px] text-[var(--gg-meta)]">
          +{more}
        </span>
      )}
    </span>
  )
}
