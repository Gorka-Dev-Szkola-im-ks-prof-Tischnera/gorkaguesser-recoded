import type { BoardPayload } from '@/lib/puzzleBoard'
import type { PuzzlePieceMeta } from '@/lib/puzzle'

/** [x, y] in percent of the board: x of its width, y of its height. */
export type Spot = readonly [number, number]

interface BoardShape {
  /** width by height */
  ar: number
  /** a third of the frame */
  tile: number
  /** the top left corner of the frame the photo is laid in */
  frame: Spot
  /** where a piece may lie at the start: the top left corner of a tile */
  spots: readonly Spot[]
}

/** The frame is on top of a tall board with the pieces under it, or on the left of a wide one with the pieces around it. */
const SHAPES: Record<'phone' | 'computer', BoardShape> = {
  phone: { ar: 0.61, tile: 22, frame: [17, 2.5], spots: [[3, 46], [40, 47.5], [75, 45.5], [6, 60], [38, 61.5], [72, 59.5], [2, 74], [41, 75.5], [76, 73]] },
  computer: { ar: 1.3, tile: 15, frame: [4, 6], spots: [[5, 72], [22, 77], [39, 71], [53, 4], [70, 10], [84, 3], [55, 34], [72, 41], [84, 64]] },
}

export interface PieceLay {
  i: number
  w: number
  h: number
  /** its place in the photo */
  home: Spot
  /** where it lies before anybody touches it */
  start: Spot
  /** degrees it lies askew by until it is picked up */
  askew: number
  /** its torn outline: x, y, x, y in percent of its box */
  poly: number[]
  /** the same as a CSS clip-path */
  clip: string
  picture: { backgroundImage: string; backgroundSize: string; backgroundPosition: string }
}

export interface BoardLay {
  frame: { x: number; y: number; w: number }
  tile: { w: number; h: number }
  pieces: PieceLay[]
}

const within = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const outline = (poly: number[]) => `polygon(${Array.from({ length: poly.length / 2 }, (_, k) => `${poly[k * 2]}% ${poly[k * 2 + 1]}%`).join(',')})`

/** Where the piece lies in the atlas, in percent, so it holds at any size. */
function picture(p: PuzzlePieceMeta, run: BoardPayload) {
  const at = (from: number, size: number, sheet: number) => (sheet > size ? (from / (sheet - size)) * 100 : 0)
  return {
    backgroundImage: `url(${run.atlasUrl})`,
    backgroundSize: `${(run.atlasWidth / p.aw) * 100}% ${(run.atlasHeight / p.ah) * 100}%`,
    backgroundPosition: `${at(p.ax, p.aw, run.atlasWidth)}% ${at(p.ay, p.ah, run.atlasHeight)}%`,
  }
}

/** Lays the pieces the server cut out on a board of this shape. They are dealt in the order the server scattered them. */
export function layPieces(run: BoardPayload, phone: boolean): BoardLay {
  const { ar, tile, frame, spots } = SHAPES[phone ? 'phone' : 'computer']
  const w = tile * 3
  const deal = [...run.pieces].sort((a, b) => a.sx - b.sx || a.i - b.i).map((p) => p.i)
  return {
    frame: { x: frame[0], y: frame[1], w },
    tile: { w: tile, h: tile * ar },
    pieces: run.pieces.map((p) => {
      const size = { w: p.hw * w, h: p.hh * w * ar }
      const spot = spots[deal.indexOf(p.i) % spots.length]
      return {
        i: p.i,
        ...size,
        home: [frame[0] + p.hx * w, frame[1] + p.hy * w * ar],
        start: [within(spot[0] + (tile - size.w) / 2, 1, 99 - size.w), within(spot[1] + (tile * ar - size.h) / 2, 1, 99 - size.h)],
        askew: ((p.i * 37) % 17) - 8,
        poly: p.poly,
        clip: outline(p.poly),
        picture: picture(p, run),
      }
    }),
  }
}

/** Inside the board, with a little of the piece allowed over its edge. */
export const keepOn = (at: Spot, piece: PieceLay): Spot => [within(at[0], -2, 102 - piece.w), within(at[1], -2, 102 - piece.h)]

/** Close enough to its place to snap into it. */
export const fitsHome = (at: Spot, piece: PieceLay, lay: BoardLay) => Math.abs(at[0] - piece.home[0]) < lay.tile.w * 0.45 && Math.abs(at[1] - piece.home[1]) < lay.tile.h * 0.45

/** Whether a point of the piece's own box (0 to 100 each way) is on the paper and not in a torn off corner. */
export function onPaper(poly: number[], x: number, y: number): boolean {
  let inside = false
  for (let a = 0, b = poly.length - 2; a < poly.length; b = a, a += 2) {
    if (poly[a + 1] > y !== poly[b + 1] > y && x < ((poly[b] - poly[a]) * (y - poly[a + 1])) / (poly[b + 1] - poly[a + 1]) + poly[a]) inside = !inside
  }
  return inside
}
