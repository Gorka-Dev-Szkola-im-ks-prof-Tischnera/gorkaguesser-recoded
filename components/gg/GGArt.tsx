import { cn } from '@/lib/utils'
import {
  ggArt,
  ggAvatar,
  ggBadge,
  ggFrame,
  ggIcon,
  ggPanoStrip,
  ggRank,
  ggVideo,
  type GGArtKey,
  type GGBadge,
  type GGFrame,
  type GGVideo,
} from '@/lib/ggAssets'

/* eslint-disable @next/next/no-img-element -- design art is served straight
   from /public at fixed sizes; the optimiser adds a request per sticker for
   no benefit. */

/** Halftone dot wash laid over every photographic surface in the design. */
export function GGDotWash({ className, opacity = 0.5 }: { className?: string; opacity?: number }) {
  return (
    <span
      aria-hidden
      className={cn('gg-dots pointer-events-none absolute inset-0 mix-blend-overlay', className)}
      style={{ opacity }}
    />
  )
}

/** Ink gradient that keeps white type legible over artwork. */
export function GGScrim({
  className,
  from = 'rgb(11 7 19 / 0.2)',
  to = 'rgb(11 7 19 / 0.85)',
}: {
  className?: string
  from?: string
  to?: string
}) {
  return (
    <span
      aria-hidden
      className={cn('pointer-events-none absolute inset-0', className)}
      style={{ background: `linear-gradient(180deg, ${from} 0%, ${to} 100%)` }}
    />
  )
}

/**
 * A panorama strip drifting slowly behind a panel — the design's stand-in for
 * a live 360° view on non-gameplay screens.
 */
export function GGPanoBackdrop({
  index = 1,
  seconds = 46,
  className,
  style,
}: {
  index?: number
  seconds?: number
  className?: string
  style?: React.CSSProperties
}) {
  return (
    <span
      aria-hidden
      className={cn('pointer-events-none absolute inset-0', className)}
      style={{
        background: `url('${ggPanoStrip(index)}') 0% 50% / auto 128% repeat-x`,
        animation: `ggpan ${seconds}s linear infinite alternate`,
        ...style,
      }}
    />
  )
}

/** Looping texture film — chrome sweeps, spray blooms, drifting grids. */
export function GGVideoTexture({
  name,
  opacity = 0.3,
  blend = 'screen',
  className,
}: {
  name: GGVideo
  opacity?: number
  blend?: React.CSSProperties['mixBlendMode']
  className?: string
}) {
  return (
    <video
      src={ggVideo(name)}
      autoPlay
      muted
      loop
      playsInline
      aria-hidden
      className={cn('pointer-events-none absolute inset-0 h-full w-full object-cover', className)}
      style={{ opacity, mixBlendMode: blend }}
    />
  )
}

/** A spray splotch sitting under a card corner, or masking a colour block. */
export function GGSplotch({
  art = 'splotchMagenta',
  className,
  style,
}: {
  art?: Extract<GGArtKey, `splotch${string}`>
  className?: string
  style?: React.CSSProperties
}) {
  return (
    <img
      src={ggArt(art)}
      alt=""
      aria-hidden
      draggable={false}
      className={cn('pointer-events-none absolute select-none', className)}
      style={style}
    />
  )
}

/**
 * Portrait in a die-cut frame. `src` falls back to one of the six default
 * avatars so a user without a picture still gets art rather than a grey disc.
 */
export function GGAvatarFrame({
  src,
  fallbackIndex = 1,
  frame,
  size = 64,
  alt = '',
  className,
}: {
  src?: string | null
  fallbackIndex?: number
  frame?: GGFrame
  size?: number
  alt?: string
  className?: string
}) {
  return (
    <span
      className={cn('relative inline-block flex-none', className)}
      style={{ width: size, height: size }}
    >
      <img
        src={src || ggAvatar(fallbackIndex)}
        alt={alt}
        draggable={false}
        className="h-full w-full rounded-full border-[3px] border-[var(--gg-edge)] object-cover shadow-[2px_3px_0_var(--gg-shadow)]"
      />
      {frame && (
        <img
          src={ggFrame(frame)}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 select-none"
          style={{ width: size * 1.42, height: size * 1.42 }}
        />
      )}
    </span>
  )
}

/** Rank medal, tier 1–6. `size` is optical width; height follows the art. */
export function GGRankMedal({
  tier,
  size = 44,
  alt = '',
  className,
}: {
  tier: number
  size?: number
  alt?: string
  className?: string
}) {
  return (
    <img
      src={ggRank(tier)}
      alt={alt}
      aria-hidden={alt === '' ? true : undefined}
      draggable={false}
      width={size}
      className={cn('flex-none select-none', className)}
      style={{ width: size, height: 'auto', filter: 'drop-shadow(2px 3px 0 var(--gg-shadow))' }}
    />
  )
}

/**
 * Achievement badge art, greyed out until earned. `size` is optical width;
 * height follows the art.
 */
export function GGBadgeArt({
  name,
  earned = true,
  size = 56,
  alt = '',
  className,
}: {
  name: GGBadge
  earned?: boolean
  size?: number
  alt?: string
  className?: string
}) {
  return (
    <img
      src={ggBadge(name)}
      alt={alt}
      aria-hidden={alt === '' ? true : undefined}
      draggable={false}
      width={size}
      className={cn('flex-none select-none', !earned && 'opacity-35 grayscale', className)}
      style={{
        width: size,
        height: 'auto',
        filter: earned ? 'drop-shadow(2px 3px 0 var(--gg-shadow))' : undefined,
      }}
    />
  )
}

/**
 * One of the 105 flat icons. `size` is the optical WIDTH — the art is not
 * square, so forcing a square box makes a tall glyph and a wide glyph carry
 * wildly different amounts of ink. Height follows the aspect ratio.
 */
export function GGIcon({
  group,
  name,
  size = 20,
  ink = false,
  alt = '',
  className,
}: {
  group: Parameters<typeof ggIcon>[0]
  name: string
  size?: number
  /** Invert the art when the surface flips to the light scheme. */
  ink?: boolean
  alt?: string
  className?: string
}) {
  return (
    <img
      src={ggIcon(group, name)}
      alt={alt}
      aria-hidden={alt === '' ? true : undefined}
      draggable={false}
      width={size}
      className={cn('inline-block flex-none select-none', ink && 'gg-inkart', className)}
      style={{ width: size, height: 'auto' }}
    />
  )
}

/**
 * Coin / gem / XP glyph — the three currencies, matched on optical width so
 * they sit at the same weight beside each other.
 */
export function GGCurrencyIcon({
  kind,
  size = 16,
  className,
}: {
  kind: 'coins' | 'gems' | 'xp'
  size?: number
  className?: string
}) {
  const src = kind === 'coins' ? ggArt('coin') : kind === 'gems' ? ggArt('gem') : ggArt('xpOrb')
  const label = kind === 'coins' ? 'monety' : kind === 'gems' ? 'gemy' : 'XP'
  return (
    <img
      src={src}
      alt={label}
      draggable={false}
      width={size}
      className={cn('inline-block flex-none select-none', className)}
      style={{ width: size, height: 'auto' }}
    />
  )
}
