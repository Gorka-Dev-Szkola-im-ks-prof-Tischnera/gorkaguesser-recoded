/**
 * Cutting a square into ragged pieces, as if with scissors.
 *
 * Pure geometry: no image work, no I/O, no Date. The generator uses it to mask
 * pixels and the client uses the same numbers to clip and to place, so this file
 * is the single description of what a day's cut actually is.
 *
 * ── The tiling guarantee ───────────────────────────────────────────────────
 * Generating a polygon per piece and hoping the neighbours line up does not
 * work: any wobble that is not shared opens a seam or an overlap, and no epsilon
 * fixes that in general. So the EDGES are generated once and shared. Two
 * neighbouring pieces consume the same array of points, one forward and one
 * reversed, which makes the tiling exact by construction however wild the
 * raggedness gets.
 *
 *   lattice   P[r][c], the (rows+1) x (cols+1) corners, jittered
 *   H[r][c]   the polyline from P[r][c] to P[r][c+1]
 *   V[r][c]   the polyline from P[r][c] to P[r+1][c]
 *
 *   piece (r,c) = H[r][c] → V[r][c+1] → reverse(H[r+1][c]) → reverse(V[r][c])
 *
 * ── The ragged profile ─────────────────────────────────────────────────────
 * One perpendicular push per edge reads as a wave. Recursive midpoint
 * displacement with a decaying amplitude reads as torn paper, which is the
 * brief. Three levels gives seven interior points, which is plenty at the sizes
 * these pieces are drawn.
 *
 * Everything is in unit coordinates: the square is [0,1] x [0,1]. Callers scale.
 */

export interface Pt {
  x: number
  y: number
}

export interface CutPiece {
  /** Index in the solved picture: row-major, so piece i belongs at cell i. */
  i: number
  /** Closed ring in unit coordinates. */
  outline: Pt[]
  /** Tight bounds of `outline`, in unit coordinates. */
  bbox: { x: number; y: number; w: number; h: number }
}

export interface CutGeometry {
  cols: number
  rows: number
  pieces: CutPiece[]
}

/* ── Tuning ────────────────────────────────────────────────────────────────
   THE CONSTRAINT THAT MATTERS, and the reason these are not free knobs:

     max deviation of an edge from its chord
       D = AMP * (1 + ROUGHNESS + ROUGHNESS^2) ~= 1.85 * AMP ~= 0.24 cells

     two neighbouring parallel edges can each lean toward the other, and each
     of their lattice endpoints can jitter toward the other, so

       2 * JITTER + 2 * D  <  1
       0.34      + 0.48    =  0.82  <  1   OK

   Raise AMP to "make it more ragged" and pieces start crossing each other:
   the cut stops being a tiling, and the failure is silent — the atlas still
   builds, the pieces just overlap and leave holes. Re-do the arithmetic before
   touching either number.
   ────────────────────────────────────────────────────────────────────────── */

/** Recursion depth. 3 gives 2^3 - 1 = 7 interior points per edge. */
const DEPTH = 3

/** Amplitude decay per level. */
const ROUGHNESS = 0.55

/** Top-level displacement, in cell widths. */
const AMP = 0.13

/** Lattice corner jitter, in cell widths. */
const JITTER = 0.17

/**
 * Border edges displace inward only, and gently.
 *
 * The union of the pieces is then a subset of the square, which matters for two
 * reasons: `sharp.extract` can never be handed an out-of-bounds rectangle, and
 * the corner pieces read as torn rather than as grid cells. The sliver lost at
 * the boundary is background, which is what a torn photo looks like anyway.
 */
const BORDER_AMP_SCALE = 0.4

/** Interior points strictly between a and b, in order. */
function displace(a: Pt, b: Pt, depth: number, amp: number, rnd: () => number, inward: 0 | 1 | -1): Pt[] {
  if (depth === 0) return []

  // Perpendicular to the chord, unnormalised.
  const nx = -(b.y - a.y)
  const ny = b.x - a.x
  const len = Math.hypot(nx, ny) || 1

  const raw = (rnd() * 2 - 1) * amp
  // On a border edge the push is one-signed, so the outline can only move into
  // the square, never out of it.
  const off = inward === 0 ? raw : inward * Math.abs(raw)

  const m: Pt = {
    x: (a.x + b.x) / 2 + (nx / len) * off,
    y: (a.y + b.y) / 2 + (ny / len) * off,
  }

  return [
    ...displace(a, m, depth - 1, amp * ROUGHNESS, rnd, inward),
    m,
    ...displace(m, b, depth - 1, amp * ROUGHNESS, rnd, inward),
  ]
}

/** The full polyline for one lattice edge, endpoints included. */
function edge(a: Pt, b: Pt, amp: number, rnd: () => number, inward: 0 | 1 | -1): Pt[] {
  return [a, ...displace(a, b, DEPTH, amp, rnd, inward), b]
}

const reversed = (pts: Pt[]): Pt[] => [...pts].reverse()
/** Drop the leading point — the previous side already emitted this corner. */
const tail = (pts: Pt[]): Pt[] => pts.slice(1)

/**
 * Cut the unit square into `cols x rows` ragged pieces.
 *
 * `rnd` must be seeded by the caller so a day's cut is reproducible; see
 * `mulberry32` / `dayHash` in lib/rng.ts.
 */
export function cutSquare(cols: number, rows: number, rnd: () => number): CutGeometry {
  const cw = 1 / cols
  const ch = 1 / rows

  // ── Lattice ──────────────────────────────────────────────────────────────
  // Corners on the outline are pinned across the border but free to slide along
  // it, so even the square's edge is not a straight grid.
  const P: Pt[][] = []
  for (let r = 0; r <= rows; r++) {
    P[r] = []
    for (let c = 0; c <= cols; c++) {
      const pinX = c === 0 || c === cols
      const pinY = r === 0 || r === rows
      P[r][c] = {
        x: pinX ? (c === 0 ? 0 : 1) : c * cw + (rnd() * 2 - 1) * JITTER * cw,
        y: pinY ? (r === 0 ? 0 : 1) : r * ch + (rnd() * 2 - 1) * JITTER * ch,
      }
    }
  }

  // ── Shared edges ─────────────────────────────────────────────────────────
  // Amplitude is expressed in cell widths, so it scales with the cell.
  const hAmp = AMP * ch
  const vAmp = AMP * cw

  /** H[r][c]: left-to-right along row boundary r. */
  const H: Pt[][][] = []
  for (let r = 0; r <= rows; r++) {
    H[r] = []
    for (let c = 0; c < cols; c++) {
      const border = r === 0 || r === rows
      // Going left-to-right, the perpendicular points down (+y). The top border
      // must bulge down into the square, the bottom border must bulge up.
      const inward: 0 | 1 | -1 = !border ? 0 : r === 0 ? 1 : -1
      H[r][c] = edge(P[r][c], P[r][c + 1], border ? hAmp * BORDER_AMP_SCALE : hAmp, rnd, inward)
    }
  }

  /** V[r][c]: top-to-bottom along column boundary c. */
  const V: Pt[][][] = []
  for (let r = 0; r < rows; r++) {
    V[r] = []
    for (let c = 0; c <= cols; c++) {
      const border = c === 0 || c === cols
      // Going top-to-bottom, the perpendicular points left (-x). The left
      // border must bulge right, the right border must bulge left.
      const inward: 0 | 1 | -1 = !border ? 0 : c === 0 ? -1 : 1
      V[r][c] = edge(P[r][c], P[r + 1][c], border ? vAmp * BORDER_AMP_SCALE : vAmp, rnd, inward)
    }
  }

  // ── Walk each piece around its four shared edges ─────────────────────────
  const pieces: CutPiece[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const outline: Pt[] = [
        ...H[r][c],                            // top, left to right
        ...tail(V[r][c + 1]),                  // right, top to bottom
        ...tail(reversed(H[r + 1][c])),        // bottom, right to left
        ...tail(reversed(V[r][c])).slice(0, -1), // left, bottom to top, minus the closing duplicate
      ]

      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
      for (const p of outline) {
        if (p.x < minX) minX = p.x
        if (p.y < minY) minY = p.y
        if (p.x > maxX) maxX = p.x
        if (p.y > maxY) maxY = p.y
      }

      pieces.push({
        i: r * cols + c,
        outline,
        bbox: { x: minX, y: minY, w: maxX - minX, h: maxY - minY },
      })
    }
  }

  return { cols, rows, pieces }
}

/** Signed area of a ring, x2. Used by the generator's self-check. */
export function ringArea(outline: Pt[]): number {
  let sum = 0
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i]
    const b = outline[(i + 1) % outline.length]
    sum += a.x * b.y - b.x * a.y
  }
  return Math.abs(sum) / 2
}
