import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'
import { UserAvatar } from '@/components/UserAvatar'
import type { PlayerChipData } from '@/lib/playerCosmetics'
import { PlayerName } from './PlayerName'
import { PlayerTag } from './PlayerTag'
import { BadgeRow } from '@/components/badges/BadgeRow'

export type PlayerChipSize = 'sm' | 'md' | 'lg'

/* Fixed avatar boxes, so a row never shifts when a picture or a frame loads.
   A frame's decor reaches a quarter of the avatar past its box (it is drawn
   on a 150 px viewBox around a 100 px portrait), which the gap leaves room
   for; the ring itself is a few px and sits inside the gap. */
const SIZES: Record<PlayerChipSize, { avatar: number; gap: string; name: string; tag: 'sm' | 'md' }> = {
  sm: { avatar: 28, gap: 'gap-2', name: 'text-[13px]', tag: 'sm' },
  md: { avatar: 40, gap: 'gap-2.5', name: 'text-[15px]', tag: 'sm' },
  lg: { avatar: 56, gap: 'gap-3', name: 'text-lg', tag: 'md' },
}

const META = 'font-mono text-[11px] font-bold uppercase tracking-[1px]'

export interface PlayerChipProps {
  player: PlayerChipData
  /** sm: one line (list rows, chat); md: name over tag and meta; lg: headers. */
  size?: PlayerChipSize
  /** Shown as "LVL n" in the meta line. */
  level?: number | null
  /** The school class ("2B"), shown in the meta line. */
  schoolClass?: string | null
  /** Anything else for the meta line, after level and class. */
  meta?: ReactNode
  /** Default: the player's profile. Null renders a plain block (no link). */
  href?: string | null
  /** False hides the title tag. Default true. */
  showTag?: boolean
  /** A lime dot on the avatar. */
  online?: boolean | null
  /** Marks the viewer's own row with "(TY)". */
  you?: boolean
  /** Override the avatar size (px) of the chosen size. */
  avatarSize?: number
  className?: string
  /** Classes for the name (colour on a dark surface, weight). */
  nameClassName?: string
  /** The meta line's colour class, for a chip on a coloured row. Default: the meta ink. */
  metaClassName?: string
  nameStyle?: CSSProperties
  /**
   * The player's badge ids (lib/badgesServer.ts loadBadges). md and lg show
   * the top ones as a small row after the tag; sm has no room and skips it.
   */
  badges?: readonly string[] | null
}

/**
 * A player, everywhere a player is shown: the avatar in its equipped frame,
 * the name in its nickname style and font, the title tag, and an optional
 * level, class and meta line. Links to the profile.
 *
 * No hooks and no 'use client', so a server page can render it; the avatar
 * and tag inside are client components. Everything fits a 390 px row: the
 * avatar box is fixed, the name and tag truncate, the meta line is one line.
 * Every effect on it is CSS, so reduced motion (OS or the "mniej ruchu"
 * switch) stops it like any other cosmetic.
 */
export function PlayerChip({
  player,
  size = 'sm',
  level,
  schoolClass,
  meta,
  href,
  showTag = true,
  online,
  you,
  avatarSize,
  className,
  nameClassName,
  metaClassName,
  nameStyle,
  badges,
}: PlayerChipProps) {
  const s = SIZES[size]
  const px = avatarSize ?? s.avatar
  const c = player.cosmetics ?? null
  const name = player.displayName || player.username
  const tag = showTag ? c?.title ?? null : null
  const metaBits = [
    level != null ? `LVL ${level}` : null,
    schoolClass ? `Klasa ${schoolClass}` : null,
  ].filter(Boolean) as string[]
  const hasMeta = metaBits.length > 0 || meta != null
  const metaCls = `min-w-0 truncate ${META} ${metaClassName ?? 'text-[var(--gg-meta)]'}`
  const target = href === undefined ? `/profile/${encodeURIComponent(player.username)}` : href
  const showBadges = size !== 'sm' && !!badges && badges.length > 0

  const body = (
    <>
      {/* The name is the label; the portrait is decoration (its alt would
          read the username a second time). */}
      <span aria-hidden className="relative flex-none" style={{ width: px, height: px }}>
        <UserAvatar
          avatarUrl={player.avatarUrl ?? null}
          username={player.username}
          size={px}
          frameEffect={c?.frameEffect ?? null}
        />
        {online && (
          <span
            className="absolute -bottom-0.5 -right-0.5 z-20 h-3 w-3 rounded-full border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)]"
          />
        )}
      </span>

      <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 text-left leading-tight">
        <span className="flex min-w-0 items-center gap-1.5">
          <PlayerName
            name={name}
            nameEffect={c?.nameEffect}
            fontName={c?.fontName}
            className={`font-ui font-bold ${s.name} ${nameClassName ?? ''}`}
            style={nameStyle}
          />
          {you && <span className="flex-none font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-pink)]">(TY)</span>}
          {online && <span className="sr-only">, online</span>}
          {size === 'sm' && tag && <PlayerTag title={tag} size={s.tag} className="flex-none" />}
        </span>
        {size !== 'sm' && (tag || hasMeta || showBadges) && (
          <span className="flex min-w-0 items-center gap-1.5">
            {tag && <PlayerTag title={tag} size={s.tag} className="flex-none" />}
            {showBadges && <BadgeRow ids={badges} max={size === 'lg' ? 3 : 2} size={size === 'lg' ? 20 : 16} />}
            {hasMeta && (
              <span className={metaCls}>
                {metaBits.join(' · ')}
                {metaBits.length > 0 && meta != null ? ' · ' : null}
                {meta}
              </span>
            )}
          </span>
        )}
        {size === 'sm' && hasMeta && (
          <span className={metaCls}>
            {metaBits.join(' · ')}
            {metaBits.length > 0 && meta != null ? ' · ' : null}
            {meta}
          </span>
        )}
      </span>
    </>
  )

  const root = `flex min-w-0 items-center ${s.gap} ${className ?? ''}`
  if (target) {
    return (
      <Link
        href={target}
        className={`${root} min-h-11 text-[var(--gg-ink)] no-underline transition-opacity hover:opacity-85`}
      >
        {body}
      </Link>
    )
  }
  return <span className={`${root} text-[var(--gg-ink)]`}>{body}</span>
}
