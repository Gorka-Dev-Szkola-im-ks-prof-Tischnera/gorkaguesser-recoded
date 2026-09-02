/**
 * Reading and cropping panorama pixels.
 *
 * ⚠ NOTHING HERE MAY RUN ON A REQUEST PATH.
 *
 * `server.ts` sets `sharp.cache(false)` and `sharp.concurrency(1)` deliberately
 * to keep libvips' native memory off the heap of a single-process server. A
 * panorama is a multi-megapixel equirectangular JPEG; decoding one inside a
 * request would block the only libvips worker and spike RSS on a box that also
 * runs the socket server. Call this from `scripts/generatePuzzle.mjs` or an
 * admin action, and store the result.
 *
 * Two things this file exists to centralise:
 *
 *  1. `panoramaPath` is heterogeneous. Older rows hold a site-relative path
 *     (`/panoramas/pano_12.jpg`, served from `public/`); rows uploaded through
 *     the admin panel hold an absolute R2 URL. Every consumer used to have to
 *     know that.
 *  2. Equirectangular projection stretches the poles. A crop taken from the top
 *     or bottom of the image is a smeared, unrecognisable mess, so a jigsaw tile
 *     has to come from the middle latitudes.
 */

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import type { CutGeometry } from '@/lib/jigsawCut'

/**
 * The vertical band a crop may be taken from, as a fraction of image height.
 *
 * 0.25–0.75 keeps the window inside the middle half of the sphere, which is
 * where the walls, doors and lockers are. Above and below that, equirectangular
 * pixels are stretched horizontally by 1/cos(latitude) and the tile stops
 * looking like a place.
 */
export const SAFE_BAND_TOP = 0.25
export const SAFE_BAND_BOTTOM = 0.75

/** Read the bytes for a panorama, wherever it happens to live. */
export async function readPanoramaBytes(panoramaPath: string): Promise<Buffer> {
  if (/^https?:\/\//i.test(panoramaPath)) {
    const res = await fetch(panoramaPath)
    if (!res.ok) throw new Error(`panorama fetch failed: ${res.status} ${panoramaPath}`)
    return Buffer.from(await res.arrayBuffer())
  }
  // Site-relative: served out of public/, so that is where the file is.
  const rel = panoramaPath.replace(/^\/+/, '')
  return readFile(path.join(process.cwd(), 'public', rel))
}

export interface CropWindow {
  left: number
  top: number
  size: number
}

/** A crop that is essentially black or blown out is unplayable at any entropy. */
const MIN_MEAN_LUMA = 45
const MAX_MEAN_LUMA = 215

/**
 * How "interesting" a crop is, 0–1.
 *
 * Nothing in the database records which part of a panorama is worth looking at,
 * so a hash-picked window lands on a blank corridor wall about as often as not —
 * and a jigsaw of nine near-identical squares is not solvable, it is a
 * coin-flip.
 *
 * The obvious measure — mean absolute deviation of luminance — does not work.
 * It was tried first and it rates a single hard edge on an otherwise flat field
 * (one pipe against a dark wall) as highly as a genuinely detailed scene: a
 * measured crop scored 0.47 on MAD while being two tones and completely
 * unsolvable. What actually separates them is *tonal variety*:
 *
 *   entropy  Shannon entropy of a 32-bin luminance histogram. Two tones score
 *            low however hard the edge between them is.
 *   spread   share of those bins holding at least 1% of pixels — "how many
 *            distinct tones are really present".
 *
 * The result is their geometric mean, so a crop must do well on BOTH; being
 * high-contrast is not enough on its own. Measured over real panoramas, good
 * crops land at 0.55–0.80 and flat ones at 0.15–0.35.
 */
export async function cropInterest(image: sharp.Sharp, window: CropWindow): Promise<number> {
  const { data } = await image
    .clone()
    .extract({ left: window.left, top: window.top, width: window.size, height: window.size })
    .resize(32, 32, { fit: 'fill' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const bins = new Array<number>(32).fill(0)
  let sum = 0
  for (const v of data) {
    bins[v >> 3]++
    sum += v
  }

  const meanLuma = sum / data.length
  if (meanLuma < MIN_MEAN_LUMA || meanLuma > MAX_MEAN_LUMA) return 0

  let entropy = 0
  const floor = data.length * 0.01
  let populated = 0
  for (const count of bins) {
    if (!count) continue
    if (count >= floor) populated++
    const p = count / data.length
    entropy -= p * Math.log2(p)
  }

  const normalisedEntropy = entropy / 5 // log2(32)
  const spread = populated / 32
  return Math.sqrt(normalisedEntropy * spread)
}

/**
 * How much of the safe band a crop fills when the caller does not name a size.
 *
 * 1 would be the widest square that stays out of the stretched poles — on a 2:1
 * equirectangular sphere that is a 90 degree view, and it is what "as far back
 * as the camera goes" means here. 0.9 gives up four degrees of that in exchange
 * for somewhere to move the window vertically, so two days cut from the same
 * panorama are not the same photograph.
 */
export const CROP_BAND_FILL = 0.9

/** The widest square crop worth taking from an image of this shape. */
export function bandCropSize(width: number, height: number): number {
  const band = Math.floor(height * (SAFE_BAND_BOTTOM - SAFE_BAND_TOP))
  return Math.max(0, Math.min(width, Math.floor(band * CROP_BAND_FILL)))
}

export interface PickCropOptions {
  /**
   * Square side in source pixels. Omit for the widest square the safe band
   * allows, which is what the daily puzzle wants: a whole corridor rather than
   * a keyhole onto one locker door.
   */
  size?: number
  /** Never return a window narrower than this; below it, try another panorama. */
  minSize?: number
  /** Candidates to consider before taking the best. */
  candidates?: number
  /** Below this, every candidate was flat — the caller should try another panorama. */
  minInterest?: number
  /** Injected so a day's puzzle is reproducible. */
  random: () => number
}

export interface PickedCrop extends CropWindow {
  interest: number
}

/**
 * Choose a crop window from the middle latitudes, preferring visual interest.
 *
 * Returns `null` when every candidate was flat, which is the signal to move on
 * to a different panorama rather than ship a jigsaw of blank wall.
 */
export async function pickInterestingCrop(
  image: sharp.Sharp,
  opts: PickCropOptions,
): Promise<PickedCrop | null> {
  const meta = await image.metadata()
  const width = meta.width ?? 0
  const height = meta.height ?? 0
  if (!width || !height) return null

  const bandTop = Math.floor(height * SAFE_BAND_TOP)
  const bandBottom = Math.floor(height * SAFE_BAND_BOTTOM)
  const size = Math.min(opts.size ?? bandCropSize(width, height), width, bandBottom - bandTop)
  if (size < Math.max(64, opts.minSize ?? 0)) return null

  const candidates = opts.candidates ?? 32
  // 0.45 is above every flat crop measured and below every good one. Raising it
  // costs generation attempts; lowering it ships jigsaws of blank wall.
  const minInterest = opts.minInterest ?? 0.45

  let best: PickedCrop | null = null
  for (let i = 0; i < candidates; i++) {
    const left = Math.floor(opts.random() * (width - size))
    const top = bandTop + Math.floor(opts.random() * Math.max(1, bandBottom - bandTop - size))
    const interest = await cropInterest(image, { left, top, size })
    if (!best || interest > best.interest) best = { left, top, size, interest }
    // Good enough — stop early rather than decode two dozen crops for nothing.
    if (best.interest >= 0.65) break
  }

  return best && best.interest >= minInterest ? best : null
}

/**
 * Cut a square crop into `cols × rows` tiles and reassemble them in a scrambled
 * order, returning the sheet and the permutation that produced it.
 *
 * The client is only ever given the scrambled sheet, so the solution never
 * leaves the server — a player cannot read the answer out of the network tab.
 * `permutation[i]` is the index of the source tile that now sits at position i.
 */
export async function buildScrambledSheet(
  image: sharp.Sharp,
  crop: CropWindow,
  cols: number,
  rows: number,
  sheetSize: number,
  random: () => number,
): Promise<{ jpeg: Buffer; permutation: number[] }> {
  const tile = Math.floor(sheetSize / cols)
  const sheetW = tile * cols
  const sheetH = tile * rows

  const square = await image
    .clone()
    .extract({ left: crop.left, top: crop.top, width: crop.size, height: crop.size })
    .resize(sheetW, sheetH, { fit: 'fill' })
    .toBuffer()

  const count = cols * rows
  const permutation = Array.from({ length: count }, (_, i) => i)

  // Fisher–Yates on the seeded stream, then reject the identity ordering: a
  // "scramble" that leaves the picture solved is a puzzle nobody has to play.
  for (let attempt = 0; attempt < 8; attempt++) {
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[permutation[i], permutation[j]] = [permutation[j], permutation[i]]
    }
    if (permutation.some((v, i) => v !== i)) break
  }

  const tiles = await Promise.all(
    permutation.map(async (sourceIndex) =>
      sharp(square)
        .extract({
          left: (sourceIndex % cols) * tile,
          top: Math.floor(sourceIndex / cols) * tile,
          width: tile,
          height: tile,
        })
        .toBuffer(),
    ),
  )

  const jpeg = await sharp({
    create: { width: sheetW, height: sheetH, channels: 3, background: '#000000' },
  })
    .composite(
      tiles.map((input, position) => ({
        input,
        left: (position % cols) * tile,
        top: Math.floor(position / cols) * tile,
      })),
    )
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer()

  return { jpeg, permutation }
}

/* ────────────────────────────────────────────────────────────────────────────
   The scatter atlas
   ──────────────────────────────────────────────────────────────────────────── */

/**
 * Cut a crop into ragged pieces and pack them into one image.
 *
 * ── Why the alpha is baked in ──────────────────────────────────────────────
 * The cheap build is a JPEG atlas of bare bounding boxes plus a client-side
 * `clip-path`. It is wrong, and not for a cosmetic reason: the bounding box of a
 * ragged piece overlaps its neighbours' territory, so every cell would carry
 * slivers of the pieces next to it. That is an adjacency oracle — enough to
 * reassemble the picture without solving anything. Masking each piece before it
 * is packed means every pixel outside a piece is simply gone, so the atlas is
 * shuffled cells of disjoint cut-outs and reassembling it IS solving the puzzle.
 * That is the same guarantee `buildScrambledSheet` gives, slightly stronger.
 *
 * ── Why lossy WebP ─────────────────────────────────────────────────────────
 * PNG needs the alpha, and PNG at 1500² of photographic content is 3–5 MB, which
 * is not a thing to send a phone every morning. Lossy WebP with
 * `alphaQuality: 100` keeps the cut edge crisp while the photograph compresses
 * like a JPEG, landing around 150–250 KB.
 *
 * ⚠ Runs in the generator only. See this file's header.
 */

export interface ScatterPieceGeometry {
  i: number
  /** Atlas cell rect, in atlas pixels. */
  ax: number
  ay: number
  aw: number
  ah: number
  /** Home bounding box, in unit coordinates. */
  hx: number
  hy: number
  hw: number
  hh: number
  /** Outline as percentages of the piece's own box, flat [x0,y0,x1,y1,…]. */
  poly: number[]
}

export interface ScatterAtlas {
  webp: Buffer
  atlasW: number
  atlasH: number
  pieces: ScatterPieceGeometry[]
}

/** Gutter between atlas cells, so neighbouring cells cannot bleed into each other. */
const ATLAS_GUTTER = 4

/**
 * Pull the outline in by this fraction of the piece box before handing it to the
 * client as a clip path.
 *
 * Lossy WebP smears colour a pixel or two across the alpha boundary. The mask
 * already cut the shape, so that smear is outside the piece — but a clip path
 * exactly on the boundary would still draw it. Insetting hides it.
 */
const CLIP_INSET = 0.012

export async function buildScatterAtlas(
  image: sharp.Sharp,
  crop: CropWindow,
  geometry: CutGeometry,
  sheetSize: number,
  random: () => number,
): Promise<ScatterAtlas> {
  // The intact photograph. Never stored, never served — it exists only long
  // enough to be cut up.
  const square = await image
    .clone()
    .extract({ left: crop.left, top: crop.top, width: crop.size, height: crop.size })
    .resize(sheetSize, sheetSize, { fit: 'fill' })
    .toBuffer()

  const cut: { geom: ScatterPieceGeometry; png: Buffer }[] = []

  for (const piece of geometry.pieces) {
    const px = piece.outline.map((p) => ({ x: p.x * sheetSize, y: p.y * sheetSize }))

    // One pixel of slack, then clamped: `cutSquare` guarantees the outline stays
    // inside the unit square, so this only ever absorbs rounding.
    const bx = Math.max(0, Math.floor(Math.min(...px.map((q) => q.x))) - 1)
    const by = Math.max(0, Math.floor(Math.min(...px.map((q) => q.y))) - 1)
    const bw = Math.min(sheetSize - bx, Math.ceil(Math.max(...px.map((q) => q.x))) + 1 - bx)
    const bh = Math.min(sheetSize - by, Math.ceil(Math.max(...px.map((q) => q.y))) + 1 - by)

    const d =
      px
        .map((q, i) => `${i ? 'L' : 'M'}${(q.x - bx).toFixed(2)},${(q.y - by).toFixed(2)}`)
        .join(' ') + ' Z'

    const mask = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${bw}" height="${bh}">` +
        `<path d="${d}" fill="#fff"/></svg>`,
    )

    const png = await sharp(square)
      .extract({ left: bx, top: by, width: bw, height: bh })
      // Load-bearing: `dest-in` multiplies the destination's alpha, and without
      // this there is no alpha channel to multiply — the composite would be a
      // no-op and every piece would ship as its full rectangle.
      .ensureAlpha()
      .composite([{ input: mask, blend: 'dest-in' }])
      .png()
      .toBuffer()

    // The clip path, in percentages of this piece's own box, pulled in slightly.
    const poly: number[] = []
    for (const q of px) {
      const fx = (q.x - bx) / bw
      const fy = (q.y - by) / bh
      poly.push(
        Number((100 * (CLIP_INSET + fx * (1 - 2 * CLIP_INSET))).toFixed(1)),
        Number((100 * (CLIP_INSET + fy * (1 - 2 * CLIP_INSET))).toFixed(1)),
      )
    }

    cut.push({
      png,
      geom: {
        i: piece.i,
        ax: 0, // filled in once the packing order is known
        ay: 0,
        aw: bw,
        ah: bh,
        hx: bx / sheetSize,
        hy: by / sheetSize,
        hw: bw / sheetSize,
        hh: bh / sheetSize,
        poly,
      },
    })
  }

  // ── Pack, shuffled ───────────────────────────────────────────────────────
  // Uniform cells sized to the largest piece. Wasteful in pixels, but the waste
  // is fully transparent and costs almost nothing once encoded, and it keeps the
  // client's cell maths to one multiply.
  const cellW = Math.max(...cut.map((c) => c.geom.aw)) + ATLAS_GUTTER
  const cellH = Math.max(...cut.map((c) => c.geom.ah)) + ATLAS_GUTTER
  const gridN = Math.ceil(Math.sqrt(cut.length))
  const gridRows = Math.ceil(cut.length / gridN)

  const order = cut.map((_, i) => i)
  // Fisher–Yates on the seeded stream, then reject the identity: an atlas laid
  // out in reading order is the picture with gaps in it.
  for (let attempt = 0; attempt < 8; attempt++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[order[i], order[j]] = [order[j], order[i]]
    }
    if (order.some((v, i) => v !== i)) break
  }

  const composites = order.map((pieceIdx, slot) => {
    const left = (slot % gridN) * cellW
    const top = Math.floor(slot / gridN) * cellH
    cut[pieceIdx].geom.ax = left
    cut[pieceIdx].geom.ay = top
    return { input: cut[pieceIdx].png, left, top }
  })

  const atlasW = gridN * cellW
  const atlasH = gridRows * cellH

  const webp = await sharp({
    create: { width: atlasW, height: atlasH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite(composites)
    .webp({ quality: 80, alphaQuality: 100, effort: 5 })
    .toBuffer()

  return {
    webp,
    atlasW,
    atlasH,
    // Back into piece order, so `pieces[i].i === i` and the client can index it.
    pieces: cut.map((c) => c.geom).sort((a, b) => a.i - b.i),
  }
}
