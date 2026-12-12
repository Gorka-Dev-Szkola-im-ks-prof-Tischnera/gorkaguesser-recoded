import type { ReactNode } from 'react'
import type { BadgeId } from '@/lib/badges'

/*
 * One drawing per badge, each of its own subject: a match, a torch and a
 * bonfire for the streak steps, a shield with a tick for GorkaAPI, a hill
 * with a flag, a compass, a snowy peak and a crown for the level steps,
 * crossed swords, a boxing glove and a cup for versus wins, a pencil on a
 * ruler for the contributor, a whistle for the moderator and a bug under a
 * magnifier for the bug catcher. No discs, no recoloured copies.
 *
 * Die-cut sticker style on a 48 x 48 box: every body shape is drawn twice,
 * first fat in cream (the halo), then filled with an ink outline, so the
 * art reads on the light and the dark wall alike. Static: no animation, so
 * there is nothing for reduced motion to stop.
 *
 * No hooks and no 'use client': server pages and PlayerChip render it.
 */

const INK = '#141118'
const HALO = '#fff8ec'
const PAPER = '#fdfbf4'
const PINK = '#ff3d9a'
const YELLOW = '#ffd02e'
const LIME = '#8fd41f'
const CYAN = '#22c9e0'
const PURPLE = '#7b2ff2'
const ORANGE = '#ff6b1a'
const RED = '#e5243b'
const STEEL = '#e7e3ee'
const METAL = '#c9c2d6'
const WOOD = '#a0622d'
const WOOD_DARK = '#8a4b22'
const WOOD_LIGHT = '#e9b87c'

/** A body shape: halo underneath, then filled with an ink outline. `fill: 'none'` for a stroke (a pole, a cord). */
interface Shape { d: string; fill: string }

function Sticker({ base, children, tilt }: { base: Shape[]; children?: ReactNode; tilt?: number }) {
  return (
    <g transform={tilt ? `rotate(${tilt} 24 24)` : undefined}>
      <g stroke={HALO} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
        {base.map((s, i) => <path key={i} d={s.d} fill={s.fill === 'none' ? 'none' : HALO} />)}
      </g>
      <g stroke={INK} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round">
        {base.map((s, i) => <path key={i} d={s.d} fill={s.fill} />)}
      </g>
      {children}
    </g>
  )
}

/** Thin ink lines on top of a body (ticks, laces, legs). */
function Lines({ d, width = 1.4, color = INK, opacity }: { d: string; width?: number; color?: string; opacity?: number }) {
  return <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" opacity={opacity} />
}

/** A small filled detail with a thin ink edge (a jewel, a snow cap). */
function Detail({ d, fill, width = 1.3 }: { d: string; fill: string; width?: number }) {
  return <path d={d} fill={fill} stroke={INK} strokeWidth={width} strokeLinejoin="round" />
}

const sparkle = (x: number, y: number, r = 2.6) =>
  `M${x} ${y - r * 1.6} L${x + r * 0.45} ${y - r * 0.45} L${x + r * 1.6} ${y} L${x + r * 0.45} ${y + r * 0.45} ` +
  `L${x} ${y + r * 1.6} L${x - r * 0.45} ${y + r * 0.45} L${x - r * 1.6} ${y} L${x - r * 0.45} ${y - r * 0.45} Z`

const ART: Record<BadgeId, () => ReactNode> = {
  /* 7 days: a struck match. */
  streak_7: () => (
    <Sticker
      tilt={14}
      base={[
        { d: 'M22.4 22 L25.6 22 L25 44 L23 44 Z', fill: WOOD_LIGHT },
        { d: 'M19.6 22.4 C19.6 17.8 28.4 17.8 28.4 22.4 C28.4 26 19.6 26 19.6 22.4 Z', fill: RED },
        { d: 'M24 3 C29 8 32 12 30.5 16 C29.5 18.6 27 19.6 24 19.6 C21 19.6 18.5 18.6 17.5 16 C16 12 19.5 9 21 6 C21.8 8.5 22.6 9.8 23.4 10.4 C23.6 8 23.8 5.5 24 3 Z', fill: ORANGE },
      ]}
    >
      <path d="M24 10.5 C26.4 13 27.1 14.8 26.2 16.4 C25.6 17.4 22.4 17.4 21.8 16.4 C20.9 14.8 22.4 12.6 24 10.5 Z" fill={YELLOW} />
      <Detail d={sparkle(35.5, 11, 2)} fill={YELLOW} width={1.1} />
    </Sticker>
  ),

  /* 30 days: a torch. */
  streak_30: () => (
    <Sticker
      tilt={-10}
      base={[
        { d: 'M21 27.5 L27 27.5 L25.6 45 L22.4 45 Z', fill: WOOD },
        { d: 'M15.5 21 L32.5 21 L29.5 28.5 L18.5 28.5 Z', fill: METAL },
        { d: 'M24 2 C27 7 31 9 33.5 13 C35.5 16.5 34 20 31.5 21.5 L16.5 21.5 C13.5 20 12.5 16.5 14.5 13 C15.5 11.3 17 10.5 17.5 8.5 C19 10.5 19.5 12 20.2 13 C21 9 22.5 6 24 2 Z', fill: ORANGE },
      ]}
    >
      <path d="M24.5 9 C27 12 30 14 29.5 17.5 C29.2 19.6 27.2 21 24.5 21 C21.8 21 19.6 19.8 19.4 17.6 C19.2 15.4 21 14.4 21.8 12.8 C22.6 14 23 14.8 23.4 15.4 C23.8 13 24 11 24.5 9 Z" fill={YELLOW} />
      <Lines d="M21.8 32.5 L26.2 32.5 M22.1 37.5 L25.9 37.5 M17.2 24.6 L30.8 24.6" />
    </Sticker>
  ),

  /* 100 days: a bonfire on crossed logs. */
  streak_100: () => (
    <Sticker
      base={[
        { d: 'M6 37.5 L38 29.5 L40.5 35 L8.5 43 Z', fill: WOOD_DARK },
        { d: 'M9.5 29.5 L41.5 37.5 L39 43 L7 35 Z', fill: WOOD },
        { d: 'M24 3 C28 9 34 11 34.5 19 C37 17.5 38 15 37.8 12 C42 17 42.5 26 37 32 C33 35.5 15 35.5 11 32 C5.5 26 6 18 10.5 13 C10.8 16.5 12 18.5 13.6 19.6 C13.5 12.5 19 9.5 24 3 Z', fill: RED },
      ]}
    >
      <Detail d="M24 11 C27 15 31 17 30.6 23 C32.2 22 33 20.6 33.2 19 C35.6 22.6 35 27.6 31.6 30.8 C28.8 33.2 19.2 33.2 16.4 30.8 C13 27.6 12.6 23 15 19.6 C15.4 21.6 16.2 22.8 17.2 23.4 C17.4 18 21 15.6 24 11 Z" fill={ORANGE} />
      <path d="M24 19 C26 22 28 24 27.6 27.4 C27.3 30 25.8 31 24 31 C22.2 31 20.7 30 20.4 27.4 C20 24 22 22 24 19 Z" fill={YELLOW} />
      <Detail d="M5.6 40 a2.4 2.4 0 1 0 4.8 0 a2.4 2.4 0 1 0 -4.8 0 Z" fill={WOOD_LIGHT} width={1.1} />
      <Detail d="M37.6 40 a2.4 2.4 0 1 0 4.8 0 a2.4 2.4 0 1 0 -4.8 0 Z" fill={WOOD_LIGHT} width={1.1} />
    </Sticker>
  ),

  /* GorkaAPI: a shield with a tick. */
  gorkaapi_verified: () => (
    <Sticker
      base={[
        { d: 'M24 3.5 L39.5 8.5 L39.5 21 C39.5 31.5 33 39 24 44.5 C15 39 8.5 31.5 8.5 21 L8.5 8.5 Z', fill: CYAN },
      ]}
    >
      <Lines d="M24 8 L35 11.6 L35 21 C35 28.6 30.6 34.4 24 39" color={HALO} width={1.6} opacity={0.6} />
      <Lines d="M15.5 23.5 L21.5 29.5 L33 16.5" width={7} />
      <Lines d="M15.5 23.5 L21.5 29.5 L33 16.5" width={3.4} color={LIME} />
    </Sticker>
  ),

  /* Level 10: the first hill, with a flag on top. */
  level_10: () => (
    <Sticker
      base={[
        { d: 'M24 23 L24 7', fill: 'none' },
        { d: 'M24.6 7.6 L35.5 11.4 L24.6 15.4 Z', fill: PINK },
        { d: 'M3.5 42 C8 30 15 22.5 24 22.5 C33 22.5 40 30 44.5 42 Z', fill: LIME },
      ]}
    >
      <Lines d="M11 36 l1.6 -3 l1.6 3 M30.5 31 l1.6 -3 l1.6 3 M36.4 37.6 l1.4 -2.6 l1.4 2.6 M19 33 l1.4 -2.4 l1.4 2.4" />
    </Sticker>
  ),

  /* Level 25: a brass compass. */
  level_25: () => (
    <Sticker
      base={[
        { d: 'M20.4 9 C20.4 4.6 27.6 4.6 27.6 9', fill: 'none' },
        { d: 'M7 26 C7 16.6 14.6 9 24 9 C33.4 9 41 16.6 41 26 C41 35.4 33.4 43 24 43 C14.6 43 7 35.4 7 26 Z', fill: YELLOW },
      ]}
    >
      <Detail d="M11.6 26 C11.6 19.2 17.2 13.6 24 13.6 C30.8 13.6 36.4 19.2 36.4 26 C36.4 32.8 30.8 38.4 24 38.4 C17.2 38.4 11.6 32.8 11.6 26 Z" fill={PAPER} />
      <Lines d="M24 14.8 L24 17 M35.2 26 L33 26 M24 37.2 L24 35 M12.8 26 L15 26" />
      <g transform="rotate(24 24 26)">
        <Detail d="M24 15.6 L27.2 26 L20.8 26 Z" fill={RED} />
        <Detail d="M24 36.4 L20.8 26 L27.2 26 Z" fill={CYAN} />
      </g>
      <circle cx={24} cy={26} r={1.7} fill={INK} />
    </Sticker>
  ),

  /* Level 50: a jagged peak with snow caps. */
  level_50: () => (
    <Sticker
      base={[
        { d: 'M2.5 42 L15 20 L20 27 L28 8.5 L45.5 42 Z', fill: PURPLE },
      ]}
    >
      <Detail d="M28 8.5 L33.4 19 L30.2 17.2 L27.4 20.2 L24.6 17.4 L22.4 18.8 Z" fill={PAPER} />
      <Detail d="M15 20 L18.4 26 L16.2 25 L14 26.4 L12.2 24.8 Z" fill={PAPER} />
      <Lines d="M28 22 L24 31 M33 27 L30 34" color={HALO} width={1.4} opacity={0.5} />
      <Detail d={sparkle(40, 9, 2.2)} fill={YELLOW} width={1.1} />
    </Sticker>
  ),

  /* Level 100: a crown with the hill set into it. */
  level_100: () => (
    <Sticker
      base={[
        { d: 'M6.5 36 L8.5 14.5 L17 24 L24 9.5 L31 24 L39.5 14.5 L41.5 36 Z', fill: YELLOW },
        { d: 'M6.5 36 L41.5 36 L41 42.5 L7 42.5 Z', fill: PINK },
      ]}
    >
      <Detail d="M12.5 34 C16.5 28.6 20.6 27 24 27 C27.4 27 31.5 28.6 35.5 34 Z" fill={LIME} />
      <Detail d="M8.5 11.9 a2.6 2.6 0 1 0 0.01 0 Z" fill={CYAN} />
      <Detail d="M24 6.7 a2.8 2.8 0 1 0 0.01 0 Z" fill={CYAN} />
      <Detail d="M39.5 11.9 a2.6 2.6 0 1 0 0.01 0 Z" fill={CYAN} />
      <Detail d="M24 37 L26.4 39.3 L24 41.6 L21.6 39.3 Z" fill={LIME} width={1.1} />
      <Detail d="M14 37 L16.4 39.3 L14 41.6 L11.6 39.3 Z" fill={CYAN} width={1.1} />
      <Detail d="M34 37 L36.4 39.3 L34 41.6 L31.6 39.3 Z" fill={CYAN} width={1.1} />
    </Sticker>
  ),

  /* 10 versus wins: crossed swords. */
  versus_10: () => (
    <Sticker
      base={[
        { d: 'M36 34 L11.5 7.5 L7 6.5 L8 11 L32.5 37.5 Z', fill: STEEL },
        { d: 'M39.8 32.4 L37.4 30 L28 39.4 L30.4 41.8 Z', fill: YELLOW },
        { d: 'M37.8 36.8 L35.4 39.2 L40 43.8 L42.4 41.4 Z', fill: PURPLE },
        { d: 'M12 34 L36.5 7.5 L41 6.5 L40 11 L15.5 37.5 Z', fill: STEEL },
        { d: 'M8.2 32.4 L10.6 30 L20 39.4 L17.6 41.8 Z', fill: YELLOW },
        { d: 'M10.2 36.8 L12.6 39.2 L8 43.8 L5.6 41.4 Z', fill: PINK },
      ]}
    >
      <Lines d="M14.6 34.4 L38 9.6" width={1} opacity={0.45} />
    </Sticker>
  ),

  /* 50 versus wins: a boxing glove. */
  versus_50: () => (
    <Sticker
      tilt={-8}
      base={[
        { d: 'M13 20 C13 10 20 5 28 5 C37 5 41 12 40 21 C39.5 27 36 30.5 33 32 L33 35 L15 35 L15 31 C13.5 28 13 24 13 20 Z', fill: RED },
        { d: 'M15 22 C10 21 7 24 8 28 C9 31.5 13 32 15.5 30 Z', fill: RED },
        { d: 'M14 35 L34 35 L34.5 43 L13.5 43 Z', fill: PAPER },
      ]}
    >
      <Lines d="M18 38.2 L30 38.2 M18 40.6 L30 40.6" width={1.2} />
      <Lines d="M20 14.5 C24 12.5 30 12.5 34 14.5" />
      <Lines d="M29.5 8.6 C32.6 9.6 34.8 11.8 35.4 15" color={HALO} width={1.8} opacity={0.85} />
    </Sticker>
  ),

  /* 100 versus wins: a cup. */
  versus_100: () => (
    <Sticker
      base={[
        { d: 'M14.6 9 C8 9 7 13 8 16 C9 19.5 12.5 21 15.6 21', fill: 'none' },
        { d: 'M33.4 9 C40 9 41 13 40 16 C39 19.5 35.5 21 32.4 21', fill: 'none' },
        { d: 'M21.5 28 L26.5 28 L27.5 34 L20.5 34 Z', fill: YELLOW },
        { d: 'M14.5 34 L33.5 34 L35 42.5 L13 42.5 Z', fill: PURPLE },
        { d: 'M14 5.5 L34 5.5 L33 17 C32.5 24 28.5 28.5 24 28.5 C19.5 28.5 15.5 24 15 17 Z', fill: YELLOW },
      ]}
    >
      <Detail d="M24 10.5 L25.6 13.9 L29.3 14.3 L26.5 16.8 L27.3 20.4 L24 18.5 L20.7 20.4 L21.5 16.8 L18.7 14.3 L22.4 13.9 Z" fill={PINK} width={1.1} />
      <Detail d="M19 37 L29 37 L29 39.6 L19 39.6 Z" fill={PAPER} width={1} />
      <Lines d="M17.6 8.6 L18.2 16.4" color={HALO} width={1.6} opacity={0.8} />
    </Sticker>
  ),

  /* Official contributor: a pencil across a ruler. */
  contributor: () => (
    <Sticker
      base={[
        { d: 'M5 33 L33 5 L43 15 L15 43 Z', fill: YELLOW },
        { d: 'M15 9.5 L39.5 34 L34 39.5 L9.5 15 Z', fill: PINK },
        { d: 'M5.5 5.5 L15 9.5 L9.5 15 Z', fill: WOOD_LIGHT },
        { d: 'M39.5 34 L41.5 36 L36 41.5 L34 39.5 Z', fill: METAL },
        { d: 'M41.5 36 L43.2 37.7 C44.3 38.8 44.3 40.4 43.2 41.5 L41.5 43.2 C40.4 44.3 38.8 44.3 37.7 43.2 L36 41.5 Z', fill: '#ff9ec9' },
      ]}
    >
      <Lines d="M9 29 l2.5 2.5 M13 25 l4 4 M29 9 l4 4 M33 5.5 l2 2" />
      <path d="M5.5 5.5 L8.8 6.9 L6.9 8.8 Z" fill={INK} />
      <Lines d="M12.3 12.3 L36.8 36.8" width={1.1} opacity={0.55} />
    </Sticker>
  ),

  /* Moderator: a whistle on its cord. */
  moderator: () => (
    <Sticker
      base={[
        { d: 'M17.7 14.3 C17 8 22 4 28 4 C34 4 38 7 41 11', fill: 'none' },
        { d: 'M14.5 17.6 a3.2 3.2 0 1 0 6.4 0 a3.2 3.2 0 1 0 -6.4 0', fill: 'none' },
        { d: 'M8 30 C8 22 14 17 21 17 L40 17 C42 17 43 18 43 20 L43 25 C43 26.5 42 27 40.5 27 L33 27 C33 35.5 27.5 42 20.5 42 C13.5 42 8 36.5 8 30 Z', fill: CYAN },
      ]}
    >
      <path d="M25 20.4 L31.5 20.4 L31.5 23.2 L25 23.2 Z" fill={INK} />
      <Detail d="M14.5 30.5 C14.5 27.2 17.2 24.5 20.5 24.5 C23.8 24.5 26.5 27.2 26.5 30.5 C26.5 33.8 23.8 36.5 20.5 36.5 C17.2 36.5 14.5 33.8 14.5 30.5 Z" fill={PAPER} />
      <Detail d="M17.6 30.5 a2.9 2.9 0 1 0 5.8 0 a2.9 2.9 0 1 0 -5.8 0 Z" fill={YELLOW} width={1.1} />
      <Lines d="M44 31 l2.6 2.4 M45.4 26.4 l2.2 0" width={1.6} />
    </Sticker>
  ),

  /* Bug catcher: a bug under a magnifying glass. */
  bug_catcher: () => (
    <Sticker
      base={[
        { d: 'M31 34.6 L34.6 31 L44.6 41 L41 44.6 Z', fill: PURPLE },
        { d: 'M4.5 20 C4.5 11.4 11.4 4.5 20 4.5 C28.6 4.5 35.5 11.4 35.5 20 C35.5 28.6 28.6 35.5 20 35.5 C11.4 35.5 4.5 28.6 4.5 20 Z', fill: METAL },
      ]}
    >
      <Detail d="M8.6 20 C8.6 13.7 13.7 8.6 20 8.6 C26.3 8.6 31.4 13.7 31.4 20 C31.4 26.3 26.3 31.4 20 31.4 C13.7 31.4 8.6 26.3 8.6 20 Z" fill="#bfeef6" />
      <Lines d="M14.2 17.8 L11.4 16.4 M13.9 21.4 L10.9 21.4 M14.4 24.9 L11.9 26.9 M25.8 17.8 L28.6 16.4 M26.1 21.4 L29.1 21.4 M25.6 24.9 L28.1 26.9" width={1.2} />
      <Lines d="M18.4 12.6 L16.4 9.8 M21.6 12.6 L23.6 9.8" width={1.2} />
      <Detail d="M20 13.6 C24.2 13.6 26.2 17.2 26.2 20.6 C26.2 24.6 23.4 27.2 20 27.2 C16.6 27.2 13.8 24.6 13.8 20.6 C13.8 17.2 15.8 13.6 20 13.6 Z" fill={LIME} width={1.3} />
      <path d="M17.2 14.2 C17.2 11.6 22.8 11.6 22.8 14.2 Z" fill={INK} />
      <Lines d="M20 14.4 L20 27" width={1.1} />
      <g fill={INK}>
        <circle cx={17.4} cy={19} r={1.15} />
        <circle cx={22.6} cy={19} r={1.15} />
        <circle cx={17.6} cy={23.4} r={1.15} />
        <circle cx={22.4} cy={23.4} r={1.15} />
      </g>
      <Lines d="M11.6 15.4 C12.6 12.4 15 10.4 18 9.8" color={HALO} width={1.8} opacity={0.9} />
    </Sticker>
  ),
}

export interface BadgeArtProps {
  id: BadgeId
  /** Rendered box in px (square). */
  size?: number
  className?: string
  /** Accessible name. Leave out when a visible label names the badge. */
  label?: string
}

/** The badge's sticker art. Decorative unless `label` is given. */
export function BadgeArt({ id, size = 32, className, label }: BadgeArtProps) {
  const draw = ART[id]
  if (!draw) return null
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {draw()}
    </svg>
  )
}
