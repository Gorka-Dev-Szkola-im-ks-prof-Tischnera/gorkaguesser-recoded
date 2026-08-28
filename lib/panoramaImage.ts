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

export interface PickCropOptions {
  /** Square side in source pixels. */
  size: number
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
  const size = Math.min(opts.size, width, bandBottom - bandTop)
  if (size < 64) return null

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
