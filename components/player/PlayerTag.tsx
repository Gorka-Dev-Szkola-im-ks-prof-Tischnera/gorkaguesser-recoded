import TitleBadge from '@/components/TitleBadge'
import { clampTitle, isTagStyle } from '@/components/tags/tagStyles'
import type { PlayerTitle } from '@/lib/playerCosmetics'

/**
 * The equipped title as a tag, kept to one line.
 *
 * Season tags (components/tags) already cut themselves at TITLE_MAX_CHARS.
 * The four older effects (glow, shiny, rainbow, particles) are drawn by
 * TitleBadge exactly as players bought them, so they are not clipped here
 * (a clip would eat the glow); a long old title is shortened with the same
 * 12-character rule instead, and the full title rides in `title`.
 */
export function PlayerTag({
  title,
  size = 'sm',
  className,
}: {
  title: PlayerTitle | null | undefined
  size?: 'sm' | 'md'
  className?: string
}) {
  if (!title?.name) return null
  const seasonTag = isTagStyle(title.effect)
  const shown = seasonTag ? title.name : clampTitle(title.name)
  // TitleBadge's small size is 11 px for every effect, the floor for a label.
  return (
    <span
      className={['inline-flex min-w-0 max-w-full items-center whitespace-nowrap align-middle', className].filter(Boolean).join(' ')}
      title={shown !== title.name ? title.name : undefined}
    >
      <TitleBadge name={shown} icon={title.icon} effect={title.effect} size={size} />
    </span>
  )
}
