'use client'

import { useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import type { WallTint } from './HalftoneWall'
import { useLayout } from './useLayout'
import type { LayoutSide } from '@/lib/redesign/layoutGuess'
import { Wall } from './Wall'

const ROOT: CSSProperties = {
  position: 'fixed',
  inset: 0,
  overflow: 'clip',
  background: 'linear-gradient(168deg, #3a0f86 0%, #5d18bd 46%, #93209f 100%)',
  color: '#fff8ec',
  fontFamily: 'var(--font-pakenham), var(--font-space-grotesk), system-ui, sans-serif',
  userSelect: 'none',
}

/**
 * A full screen of the game: the root the stylesheets need, the wall, the zoom, the notch, and "Powiększenie interfejsu".
 * GamePage is one of these with a title and a sheet of paper. A screen of its own (Graj, a chest, a lobby) puts its parts straight into
 * `children`, placed in the layout's own pixels: 390 wide on a phone, 1300 x 760 or more on a computer. `overlay` lies over it, zoomed the
 * same way but without the padding for the notch: sheets, dialogs, full covers.
 *
 * The page under it must have one <main id="tresc" tabIndex={-1}>: the "Przejdź do treści" link jumps there.
 */
export function Screen({
  cls,
  tint,
  wall,
  behind,
  children,
  overlay,
  server,
  label,
  style,
  still,
  onKeyDown,
}: {
  /** classes next to `gg pg ph|dt`: a look (`p-shop`), a mode (`m-solo`), `stg` for a stage */
  cls?: string
  tint?: WallTint
  /** false for a screen with its own background (a panorama), or your own wall */
  wall?: ReactNode | false
  /** between the wall and the screen, not zoomed */
  behind?: ReactNode
  children: ReactNode
  overlay?: ReactNode
  server?: LayoutSide
  label?: string
  style?: CSSProperties
  /** never scrolls, even enlarged: a panorama or a 3D scene that is moved about by hand */
  still?: boolean
  onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void
}) {
  const { phone, scale, safe, big, small } = useLayout(server)
  const root = useRef<HTMLDivElement>(null)
  // As much bigger as the box around it, so inside the layout keeps its own measures: everything grows and the window moves over it.
  const grow = still ? 1 : big
  const loose = !still && (big > 1 || small)
  return (
    <div ref={root} className={`gg pg ${phone ? 'ph' : 'dt'} ${cls ?? ''}`} style={{ ...ROOT, ...style }} aria-label={label} onKeyDown={onKeyDown}>
      {/* the wall fills the screen, also under the notch */}
      {wall === undefined ? <Wall tint={tint ?? 'solo'} phone={phone} /> : wall}
      {behind}
      {/* scrolls only when the page is bigger than the window: "Powiększenie interfejsu", or a very small window. Otherwise "clip": under "hidden" a focused field or a link to a part of the page still moves the whole screen aside */}
      <div style={{ position: 'absolute', inset: 0, overflow: loose ? 'auto' : 'clip' }}>
        <div style={{ '--safe-t': `${safe.top}px`, '--safe-b': `${safe.bottom}px`, position: 'relative', width: `${grow * 100}%`, height: `${grow * 100}%`, minWidth: small ? 1180 : undefined, minHeight: small ? 740 : undefined, zoom: typeof scale === 'number' ? scale * grow : scale } as CSSProperties}>
          <div style={{ position: 'absolute', inset: `${safe.top}px ${safe.right}px ${safe.bottom}px ${safe.left}px` }}>{children}</div>
          {overlay}
        </div>
      </div>
    </div>
  )
}
