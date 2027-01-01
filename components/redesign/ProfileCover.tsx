import type { CSSProperties } from 'react'
import { getProfileCover, START_COVER } from '@/lib/redesign/profileCovers'

/** The moving background of the whole profile. Put it first in the page; nothing for a player without a theme. */
export function ThemeBackground({ theme }: { theme?: string | null }) {
  const cover = getProfileCover(theme)
  return cover === START_COVER ? null : <div aria-hidden className={`thbg thb-${cover.id}`} />
}

/**
 * The 3D scene on top of a profile, across the full width of its parent. `height` is the height of the picture (8 : 3, it stands at the right);
 * the ground is stretched to the left, so the box can be as wide as the screen. A taller box (`style.height`) keeps the picture at its bottom.
 * Phone: height 212, top 50. Computer: height 266 in a box of 336. The bottom edge goes a little under the torn cards.
 */
export function ProfileCover({ theme, height, className = '', style }: {
  theme?: string | null
  height: number
  className?: string
  style?: CSSProperties
}) {
  const cover = getProfileCover(theme)
  const parts = Array.from({ length: cover.parts + 1 }, (_, n) => n).filter((n) => n > 0 || cover.still)
  return (
    <div aria-hidden className={`cvb cv-${cover.id} ${className}`} style={{ '--ch': `${height}px`, left: 0, right: 0, top: 0, height, ...style } as CSSProperties}>
      <i className="cvx" />
      <div className="cva">
        {parts.map((n) => (
          <i key={n} className={`cvp-${cover.id}-${n}`} />
        ))}
      </div>
      {cover.front && <i className={`cvf cvf-${cover.front}`} />}
    </div>
  )
}

/** The shape a picture of one's own is cut to, width to height. A phone shows the middle of it, 3 : 1, or it would be a thin strip. */
export const PHOTO_RATIO = 4
export const PHOTO_RATIO_PHONE = 3

/**
 * The player's own picture (User.bannerUrl) in place of the 3D scene: a print taped to the wall, always in the same shape, so what they cut
 * out is what hangs there. As wide as its parent.
 */
export function CoverPhoto({ src, whole = false, y = 50, phone, onSize }: {
  src: string
  /** show all of it on a blurred copy (User.bannerBlurBg) instead of filling the print */
  whole?: boolean
  /** which part of a picture of another shape is in view, 0 to 100 from the top */
  y?: number
  phone: boolean
  /** its own width to height, once it is there */
  onSize?: (ratio: number) => void
}) {
  return (
    <div aria-hidden className="cvph">
      <div className="cvphp">
        <div className="cvphi" style={{ aspectRatio: phone ? PHOTO_RATIO_PHONE : PHOTO_RATIO }}>
          {/* eslint-disable @next/next/no-img-element -- uploaded by the player, already cut to size in the browser */}
          {whole && <img className="cvphb" src={src} alt="" draggable={false} />}
          <img src={src} alt="" draggable={false} style={{ objectFit: whole ? 'contain' : 'cover', objectPosition: `50% ${y}%` }} onLoad={(e) => onSize?.(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} />
          {/* eslint-enable @next/next/no-img-element */}
        </div>
      </div>
      <i /><i />
    </div>
  )
}

/** A theme as a small picture: shop, battle pass, backpack. Give it a size and overflow: hidden. */
export function ThemeSwatch({ theme, className = '' }: { theme: string; className?: string }) {
  const cover = getProfileCover(theme)
  return (
    <span aria-hidden className={`th real ${className}`}>
      <i className={`thbg thb-${cover.id}`} />
      <i className={`cvs cv-${cover.id}`} />
    </span>
  )
}
