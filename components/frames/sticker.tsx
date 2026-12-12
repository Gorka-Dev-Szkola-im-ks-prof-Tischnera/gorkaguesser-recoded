import type { CSSProperties } from 'react'

/* ───────────────────────────────────────────────────────────────────────────
   The die-cut look the school-object frames share.

   The elemental frames (fire, frost, void…) are light: gradients that fade out
   into the page. The school objects are THINGS, so they are drawn the way the
   rest of the design draws things: flat colour, a hard ink line, and a cream
   halo cut around the silhouette like a sticker. The halo is what keeps a
   dark clock rim or a black keycap readable on the dark scheme, and it costs
   nothing on the light one (cream on cream).

   `Die` paints every halo of a group first and every body after, so the halo
   hugs the union of the parts instead of cutting lines between them. A group
   that animates must carry its own `Die`, so its halo moves with it.
   ─────────────────────────────────────────────────────────────────────────── */

/** Shared props of every decor renderer. */
export interface DecorProps {
  /** Unique prefix for gradient ids, so one avatar's defs never steal another's. */
  id: string
  /** False on small avatars: fewer, chunkier elements so the art still reads. */
  dense: boolean
  /** Bright colour. */
  a: string
  /** Deep colour. */
  b: string
}

/** The design's ink, identical in both schemes (it is the sticker's own line). */
export const INK = '#141118'
/** The die-cut margin around a sticker. */
export const HALO = '#fff8ec'

/** Ink line weight in viewBox units. Sparse decor is drawn at 28–51 px, where 1 unit is under half a pixel. */
export const inkW = (dense: boolean) => (dense ? 1.6 : 2.6)

export interface DiePart {
  d: string
  /** `none` (the default) draws a line: the halo is then a wider line, not a filled shape. */
  fill?: string
  /** Line colour; INK unless given. */
  stroke?: string
  /** Line weight; `inkW(dense)` unless given. */
  w?: number
  fillRule?: 'evenodd' | 'nonzero'
  /** Leave this part out of the halo (a detail inside the silhouette). */
  bare?: boolean
  opacity?: number
  className?: string
  style?: CSSProperties
}

export function Die({ parts, dense, halo = true }: { parts: DiePart[]; dense: boolean; halo?: boolean }) {
  const w = inkW(dense)
  const hw = dense ? 1.9 : 2.4
  return (
    <>
      {halo &&
        parts.map((p, i) =>
          p.bare ? null : (
            <path
              key={`h${i}`}
              d={p.d}
              fill={p.fill && p.fill !== 'none' ? HALO : 'none'}
              fillRule={p.fillRule}
              stroke={HALO}
              strokeWidth={(p.w ?? w) + hw * 2}
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity={p.opacity}
            />
          ),
        )}
      {parts.map((p, i) => (
        <path
          key={i}
          d={p.d}
          fill={p.fill ?? 'none'}
          fillRule={p.fillRule}
          stroke={p.stroke ?? INK}
          strokeWidth={p.w ?? w}
          strokeLinejoin="round"
          strokeLinecap="round"
          opacity={p.opacity}
          className={p.className}
          style={p.style}
        />
      ))}
    </>
  )
}
