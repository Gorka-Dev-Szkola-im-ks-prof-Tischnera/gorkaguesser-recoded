import type { CSSProperties, ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import LinkPending from '@/components/shell/LinkPending'
import { GGDotWash, GGScrim } from '@/components/gg'
import { ggArt } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'

/* eslint-disable @next/next/no-img-element -- small sticker art at fixed sizes */

export interface ModeTileProps {
  href: string
  title: string
  blurb: string
  /** School art behind the tile, from /public. */
  bg: string
  /** Hard shadow colour behind the title. */
  accent: string
  /** Degrees. Every tile leans its own way, like stickers on a wall. */
  tilt: number
  /** Position in the pop-in stagger. */
  index: number
  /** Guest on an account-only mode: greyed art, a padlock, a login CTA. */
  locked?: boolean
  /** The tile that should win the LCP race (the big Solo tile). */
  hero?: boolean
  /** Corner chip: what the mode gives, or the day's state. */
  badge?: ReactNode
  /** Decorative sticker art laid over the corner. */
  art?: ReactNode
  /** next/image `sizes` for the background. */
  sizes: string
  className?: string
  titleClassName?: string
}

/**
 * One mode on the main menu: a tilted card of school art with the mode's name
 * slapped on it. The whole tile is the link (a 44 px target many times over)
 * and shows a hazard-tape "Wczytuję" band while its route loads
 * (`useLinkStatus`, components/shell/LinkPending).
 *
 * Navigations from here are tagged `gg-play`, so app/(app)/template.tsx sinks
 * the menu and slams the mode in. A locked tile goes to /login instead and is
 * not tagged: the login screen lives outside the (app) shell.
 */
export default function ModeTile({
  href,
  title,
  blurb,
  bg,
  accent,
  tilt,
  index,
  locked = false,
  hero = false,
  badge,
  art,
  sizes,
  className,
  titleClassName,
}: ModeTileProps) {
  const style = { '--gg-tilt': `${tilt}deg`, '--gg-i': index } as CSSProperties
  const target = locked ? `/login?callbackUrl=${encodeURIComponent(href)}` : href

  return (
    <Link
      href={target}
      transitionTypes={locked ? undefined : ['gg-play']}
      className={cn('gg-tile', locked && 'is-locked', className)}
      style={style}
    >
      <Image
        src={bg}
        alt=""
        fill
        sizes={sizes}
        className="gg-tile-bg"
        {...(hero ? { loading: 'eager' as const, fetchPriority: 'high' as const } : null)}
      />
      <GGScrim from="rgb(11 7 19 / 0.1)" to="rgb(11 7 19 / 0.88)" />
      <GGDotWash opacity={0.4} />
      {!locked && art}

      {/* The padlock gets its own corner: a band above the text on a phone
          (the half-width tiles are too narrow to share a row with it), a
          column beside the text from `sm`. The art is 512x659. */}
      {locked && (
        <img
          src={ggArt('lockClosed')}
          alt=""
          aria-hidden
          draggable={false}
          width={512}
          height={659}
          className="gg-tile-art right-2 top-2 w-10 rotate-[10deg] sm:w-14"
        />
      )}

      {badge && !locked && <span className="absolute left-2.5 top-2.5 z-[2]">{badge}</span>}

      <span
        className={cn(
          'relative z-[2] flex flex-col items-start gap-1 p-3 sm:p-4',
          locked && 'pt-[60px] sm:pr-[76px] sm:pt-4',
        )}
      >
        <span
          className={cn('gg-tile-title text-[26px] sm:text-[30px]', titleClassName)}
          style={{ textShadow: `3px 3px 0 ${accent}` }}
        >
          {title}
          {locked && <span className="sr-only">: tylko z kontem.</span>}
        </span>
        <span
          className="font-ui text-[12px] leading-snug text-[#FFE9F4] sm:text-[13px]"
          style={{ textShadow: '0 2px 0 rgb(0 0 0 / 0.5)' }}
        >
          {blurb}
        </span>
        {locked && (
          <span className="mt-1 inline-flex min-h-8 -rotate-2 items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-1 font-mono text-[11px] font-bold uppercase leading-tight tracking-[1px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)]">
            Zaloguj szkolnym kontem
          </span>
        )}
      </span>

      <LinkPending variant="tile" />
    </Link>
  )
}
