/* ───────────────────────────────────────────────────────────────────────────
   Frame geometry shared by every decor renderer.

   One 150×150 viewBox with the avatar as the circle at (75, 75) r = 50, so the
   same numbers work at 28 px in a leaderboard row and at 160 px on a profile.
   Decor lives between R and the edge of the box; the corners (up to ~100 from
   the centre) are free for objects that are not round, like a chalkboard.

   Pure functions and constants only: nothing here imports React or CSS, so a
   seed script or a test can import it under plain Node.
   ─────────────────────────────────────────────────────────────────────────── */

import type { CSSProperties } from 'react'

/** viewBox side. The avatar owns the middle 100; decor lives in the margin. */
export const FRAME_VIEWBOX = 150
/** Centre of the avatar, on both axes. */
export const C = FRAME_VIEWBOX / 2
/** Avatar radius in viewBox units. Decor works between R and R + 25. */
export const R = 50

/** Rotation about the avatar's centre. */
export const ORIGIN: CSSProperties = { transformOrigin: '75px 75px', transformBox: 'view-box' }
/** Rotation/scale about a shape's own centre. */
export const SELF: CSSProperties = { transformOrigin: 'center', transformBox: 'fill-box' }
/** Rotation/scale about an arbitrary point of the viewBox (a hinge, a pivot). */
export const pivot = (x: number, y: number): CSSProperties => ({
  transformOrigin: `${x.toFixed(2)}px ${y.toFixed(2)}px`,
  transformBox: 'view-box',
})

/** Polar → cartesian, with 0° at twelve o'clock. */
export function xy(deg: number, r: number): [number, number] {
  const a = (deg - 90) * (Math.PI / 180)
  return [C + r * Math.cos(a), C + r * Math.sin(a)]
}
export const at = (deg: number, r: number) => xy(deg, r).map((n) => n.toFixed(2)).join(' ')

/** A triangle standing on the ring, tip pointing outward. */
export const spoke = (deg: number, from: number, to: number, spread: number) =>
  `M ${at(deg - spread, from)} L ${at(deg, to)} L ${at(deg + spread, from)} Z`

/** An arc of the circle at radius `r`, `sweep` degrees wide, centred on `deg`. */
export function arc(deg: number, r: number, sweep: number) {
  return `M ${at(deg - sweep / 2, r)} A ${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${at(deg + sweep / 2, r)}`
}

/** A closed band of the ring between radii `r1` < `r2`, from `from`° to `to`° clockwise. */
export function band(from: number, to: number, r1: number, r2: number) {
  const sweep = ((to - from) % 360 + 360) % 360
  const big = sweep > 180 ? 1 : 0
  return (
    `M ${at(from, r2)} A ${r2} ${r2} 0 ${big} 1 ${at(to, r2)} ` +
    `L ${at(to, r1)} A ${r1} ${r1} 0 ${big} 0 ${at(from, r1)} Z`
  )
}

/** The four-point sparkle: a star with concave sides, not a dot. */
export function sparkle(cx: number, cy: number, r: number, waist = 0.2) {
  const w = (r * waist).toFixed(2)
  const [x, y] = [cx.toFixed(2), cy.toFixed(2)]
  const n = (v: number) => v.toFixed(2)
  return (
    `M ${x} ${n(cy - r)} Q ${n(cx + +w)} ${n(cy - +w)} ${n(cx + r)} ${y} ` +
    `Q ${n(cx + +w)} ${n(cy + +w)} ${x} ${n(cy + r)} ` +
    `Q ${n(cx - +w)} ${n(cy + +w)} ${n(cx - r)} ${y} ` +
    `Q ${n(cx - +w)} ${n(cy - +w)} ${x} ${n(cy - r)} Z`
  )
}

/** A tapered leaf/flame body standing on the ring. */
export function tongue(deg: number, from: number, height: number, spread: number) {
  return (
    `M ${at(deg, from)} Q ${at(deg - spread, from + height * 0.45)} ${at(deg, from + height)} ` +
    `Q ${at(deg + spread * 0.85, from + height * 0.4)} ${at(deg, from)} Z`
  )
}

/** A jagged polyline running outward from the ring: lightning, a crack. */
export function jag(deg: number, from: number, to: number, steps: number, wobble: number) {
  const pts: string[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const off = i === 0 || i === steps ? 0 : (i % 2 ? wobble : -wobble)
    pts.push(at(deg + off, from + (to - from) * t))
  }
  return `M ${pts.join(' L ')}`
}

/** A rectangle with rounded corners as a path, for shapes that get rotated with the rest. */
export function roundRect(x: number, y: number, w: number, h: number, r: number) {
  const n = (v: number) => v.toFixed(2)
  return (
    `M ${n(x + r)} ${n(y)} H ${n(x + w - r)} Q ${n(x + w)} ${n(y)} ${n(x + w)} ${n(y + r)} ` +
    `V ${n(y + h - r)} Q ${n(x + w)} ${n(y + h)} ${n(x + w - r)} ${n(y + h)} ` +
    `H ${n(x + r)} Q ${n(x)} ${n(y + h)} ${n(x)} ${n(y + h - r)} ` +
    `V ${n(y + r)} Q ${n(x)} ${n(y)} ${n(x + r)} ${n(y)} Z`
  )
}

/** The avatar's own disc as a sub-path, for punching it out of a board (fill-rule evenodd). */
export const HOLE = (r: number) =>
  `M ${C - r} ${C} A ${r} ${r} 0 1 0 ${C + r} ${C} A ${r} ${r} 0 1 0 ${C - r} ${C} Z`

/** A full annulus between `r1` < `r2` about the avatar centre (paint with fill-rule evenodd). */
export const ring = (r1: number, r2: number) => `${HOLE(r2)} ${HOLE(r1)}`

/** Polar → cartesian about any centre, 0° at twelve o'clock. */
export function xyAt(cx: number, cy: number, deg: number, r: number): [number, number] {
  const a = (deg - 90) * (Math.PI / 180)
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
}

/** An arc about any centre (a bell's sound waves, a clock's sub-dial). */
export function arcAt(cx: number, cy: number, deg: number, r: number, sweep: number) {
  const p = (d: number) => xyAt(cx, cy, d, r).map((n) => n.toFixed(2)).join(' ')
  return `M ${p(deg - sweep / 2)} A ${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${p(deg + sweep / 2)}`
}

/**
 * A smooth curve through `pts` (Catmull-Rom turned into cubic Béziers).
 * Closed by default, for paint splats, snow and the outline of a palette.
 */
export function smooth(pts: [number, number][], closed = true) {
  const n = pts.length
  const p = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))])
  const f = (v: number) => v.toFixed(2)
  let d = `M ${f(pts[0][0])} ${f(pts[0][1])}`
  const last = closed ? n : n - 1
  for (let i = 0; i < last; i++) {
    const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)]
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C ${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`
  }
  return closed ? `${d} Z` : d
}

/** A splat of paint (or a continent): a wobbly closed blob of radius ~`r` at (cx, cy). */
export function splat(cx: number, cy: number, r: number, wobble: number[]) {
  const n = wobble.length
  return smooth(wobble.map((w, i) => xyAt(cx, cy, (i / n) * 360, r * w)))
}
