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
export function ProfileCover({ theme, image, whole = false, y = 50, height, className = '', style }: {
  theme?: string | null
  /** the player's own picture (User.bannerUrl): it takes the place of the 3D scene */
  image?: string | null
  /** show all of it on a blurred copy (User.bannerBlurBg) instead of filling the box */
  whole?: boolean
  /** which part of a filled picture is in view, 0 to 100 from the top */
  y?: number
  height: number
  className?: string
  style?: CSSProperties
}) {
  const cover = getProfileCover(theme)
  if (image) {
    const url = `url(${JSON.stringify(image)})`
    return (
      <div aria-hidden className={`cvb ${className}`} style={{ '--ch': `${height}px`, left: 0, right: 0, top: 0, height, ...style } as CSSProperties}>
        <i className="cvob" style={{ backgroundImage: url }} />
        <i className={`cvo ${whole ? 'whole' : ''}`} style={{ backgroundImage: url, backgroundPosition: `50% ${y}%` }} />
      </div>
    )
  }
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
