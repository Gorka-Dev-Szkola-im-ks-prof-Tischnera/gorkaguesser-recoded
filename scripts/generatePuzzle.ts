/**
 * Generate the daily jigsaw.
 *
 *   npx tsx scripts/generatePuzzle.ts              # today, skip if it exists
 *   npx tsx scripts/generatePuzzle.ts 2026-09-01   # a specific UTC day
 *   npx tsx scripts/generatePuzzle.ts today --force  # regenerate
 *   npx tsx scripts/generatePuzzle.ts --ahead 7     # today plus the next 7 days
 *
 * Run it from a cron a few minutes before UTC midnight, or with `--ahead` once a
 * week. It is deliberately NOT wired into a request path: decoding a
 * multi-megapixel equirectangular JPEG through libvips, which server.ts pins to
 * a single worker, is not something to do while a player waits.
 *
 * Determinism: everything is seeded from the day key, so re-running for the same
 * date without `--force` is a no-op, and with `--force` produces the same puzzle
 * unless the panorama pool itself has changed.
 *
 * ── Two variants per day ───────────────────────────────────────────────────
 * A is the crop the day opens on. B is what the once-per-run "obróć kamerę"
 * swaps to: the same panorama seen in a different direction, because the crop
 * heuristic will occasionally land on a blank wall and a blank wall is not a
 * puzzle. B is built HERE rather than on demand — see this file's header for
 * why nothing may decode a panorama on a request path.
 */

import sharp from 'sharp'
import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import 'dotenv/config'

import { mulberry32, dayHash } from '../lib/rng'
import { utcDayKey } from '../lib/dayUtils'
import {
  readPanoramaBytes,
  pickInterestingCrop,
  cropInterest,
  buildScatterAtlas,
  type CropWindow,
} from '../lib/panoramaImage'
import { cutSquare } from '../lib/jigsawCut'
import {
  PUZZLE_COLS,
  PUZZLE_ROWS,
  PUZZLE_SHEET_SIZE,
  PUZZLE_MIN_CROP_SIZE,
  PUZZLE_RECIPE,
  scatterPositions,
  type PuzzlePieceMeta,
} from '../lib/puzzle'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter })

/** How many panoramas to try before giving up on a day. */
const MAX_PANORAMA_TRIES = 8

/**
 * How far variant B must be from variant A, as a fraction of image width.
 *
 * In an equirectangular image a horizontal shift IS a camera turn, so this is
 * literally "look somewhere else". 20% of the width is roughly 72 degrees —
 * enough that the reroll shows a different wall rather than the same one
 * slightly off-centre, which is the entire point of offering it.
 *
 * A floor, not the whole rule: the windows are now about 81 degrees wide, so a
 * 72 degree turn would leave B overlapping A. `separationFor` widens it to a
 * full crop, which is the least that guarantees B shows something A did not.
 */
const MIN_VARIANT_SEPARATION = 0.2

function separationFor(cropSize: number, width: number): number {
  return Math.max(MIN_VARIANT_SEPARATION, cropSize / width)
}

/** Days after which a puzzle's image bytes are dead weight. */
const IMAGE_RETENTION_DAYS = 30

/**
 * A second crop of the same panorama, aimed somewhere else.
 *
 * Prefers a second curated `PuzzleCrop` when the owner wrote one, exactly as the
 * first crop does. Falls back to sweeping yaw a half-turn away from A.
 */
async function pickSecondCrop(
  image: sharp.Sharp,
  first: CropWindow,
  curated: CropWindow[],
  rnd: () => number,
): Promise<CropWindow | null> {
  const meta = await image.metadata()
  const width = meta.width ?? 0
  if (!width) return null

  const separation = width * separationFor(first.size, width)
  const farEnough = (left: number) => {
    // The image wraps, so the distance between two yaws is the shorter way round.
    const raw = Math.abs(left - first.left)
    return Math.min(raw, width - raw) >= separation
  }

  const other = curated.find((c) => farEnough(c.left))
  if (other) return other

  for (let i = 0; i < 24; i++) {
    // A quarter to three-quarters of a turn away from A.
    const turn = 0.25 + rnd() * 0.5
    // extract() cannot wrap the seam, so fold the window back inside the image
    // rather than stitching two extracts — that would double peak RSS on a box
    // where libvips is deliberately pinned to one worker.
    const left = Math.min(Math.max(0, Math.round(first.left + width * turn) % width), width - first.size)
    if (!farEnough(left)) continue
    const candidate = { left, top: first.top, size: first.size }
    if ((await cropInterest(image, candidate)) >= 0.45) return candidate
  }
  return null
}

/** Cut one crop into pieces, pack the atlas, and lay out the scatter. */
async function buildVariant(
  image: sharp.Sharp,
  crop: CropWindow,
  seed: number,
): Promise<{ webp: Buffer; atlasW: number; atlasH: number; pieces: PuzzlePieceMeta[] }> {
  const rnd = mulberry32(seed)
  const geometry = cutSquare(PUZZLE_COLS, PUZZLE_ROWS, rnd)
  const atlas = await buildScatterAtlas(image, crop, geometry, PUZZLE_SHEET_SIZE, rnd)

  const home = atlas.pieces.map((p) => ({ x: p.hx, y: p.hy, w: p.hw, h: p.hh }))
  const scatter = scatterPositions(atlas.pieces.length, home, rnd)

  const pieces: PuzzlePieceMeta[] = atlas.pieces.map((p, i) => ({
    ...p,
    sx: Number(scatter[i].x.toFixed(4)),
    sy: Number(scatter[i].y.toFixed(4)),
  }))

  return { webp: atlas.webp, atlasW: atlas.atlasW, atlasH: atlas.atlasH, pieces }
}

interface Args {
  dates: string[]
  force: boolean
}

function parseArgs(argv: string[]): Args {
  const force = argv.includes('--force')
  const aheadIdx = argv.indexOf('--ahead')
  const ahead = aheadIdx >= 0 ? Math.max(0, parseInt(argv[aheadIdx + 1] ?? '0', 10) || 0) : 0

  const positional = argv.filter((a) => !a.startsWith('--') && !/^\d+$/.test(a))
  const base = positional[0] && positional[0] !== 'today' ? positional[0] : utcDayKey()

  if (!/^\d{4}-\d{2}-\d{2}$/.test(base)) {
    throw new Error(`Not a YYYY-MM-DD date: ${base}`)
  }

  const dates = [base]
  for (let i = 1; i <= ahead; i++) {
    const d = new Date(`${base}T00:00:00.000Z`)
    d.setUTCDate(d.getUTCDate() + i)
    dates.push(d.toISOString().slice(0, 10))
  }
  return { dates, force }
}

async function generateFor(date: string, force: boolean): Promise<void> {
  const existing = await prisma.dailyPuzzle.findUnique({ where: { date } })

  if (existing?.generatedAt && !force) {
    /* A day built by an older recipe is rebuilt, so a change to how puzzles are
       cut reaches the week the scheduler has already generated ahead without
       anyone remembering to pass --force. The exception is a day somebody has
       already opened: swapping the atlas under a live attempt would strand every
       piece they have placed and invalidate the assembly they are working on. */
    const stale = existing.recipe < PUZZLE_RECIPE
    if (!stale) {
      console.log(`${date}  already generated (panorama ${existing.panoramaId}) — skipping`)
      return
    }
    const played = await prisma.puzzleAttempt.count({ where: { puzzleId: existing.id } })
    if (played > 0) {
      console.log(`${date}  recipe ${existing.recipe} < ${PUZZLE_RECIPE} but ${played} attempt(s) exist — leaving it`)
      return
    }
    console.log(`${date}  recipe ${existing.recipe} < ${PUZZLE_RECIPE} — rebuilding`)
  }

  // Only placed, active panoramas. `x = 0 AND y = 0` is the sentinel for "not
  // positioned on the floor plan yet", and an unplaced panorama has no answer.
  const pool = await prisma.panorama.findMany({
    where: { isActive: true, NOT: { AND: [{ x: 0 }, { y: 0 }] } },
    select: { id: true, panoramaPath: true, name: true },
  })
  if (pool.length === 0) throw new Error('No active, placed panoramas to build a puzzle from')

  const rnd = mulberry32(dayHash(date, 7))

  for (let attempt = 0; attempt < Math.min(MAX_PANORAMA_TRIES, pool.length); attempt++) {
    const panorama = pool[Math.floor(rnd() * pool.length) % pool.length]

    let image: sharp.Sharp
    try {
      image = sharp(await readPanoramaBytes(panorama.panoramaPath), { limitInputPixels: false })
    } catch (err) {
      console.warn(`${date}  panorama ${panorama.id} unreadable — ${(err as Error).message}`)
      continue
    }

    /* Prefer a window the owner curated. Nothing in the database says which part
       of a panorama is interesting, so the heuristic below is a stopgap; a
       PuzzleCrop row is the real answer and always wins. */
    const curated = await prisma.puzzleCrop.findMany({
      where: { panoramaId: panorama.id },
      select: { cropLeft: true, cropTop: true, cropSize: true },
    })

    const curatedWindows: CropWindow[] = curated.map((c) => ({
      left: c.cropLeft,
      top: c.cropTop,
      size: c.cropSize,
    }))

    const crop = curatedWindows.length
      ? (() => {
          const c = curatedWindows[Math.floor(rnd() * curatedWindows.length) % curatedWindows.length]
          return { ...c, interest: 1 }
        })()
      // No `size`: take the widest square the safe band allows. See
      // PUZZLE_MIN_CROP_SIZE for why a fixed 900px window was the wrong shape.
      : await pickInterestingCrop(image, { minSize: PUZZLE_MIN_CROP_SIZE, random: rnd })

    if (!crop) {
      console.warn(`${date}  panorama ${panorama.id} ("${panorama.name}") was flat everywhere — trying another`)
      continue
    }

    // Stored so the reveal can turn the crop window back into a direction on the
    // sphere without decoding the panorama on a request path.
    const meta = await image.metadata()

    // Independent streams per variant, so B's cut is not correlated with A's.
    const a = await buildVariant(image, crop, dayHash(date, 71))

    // A day with no reroll beats no day, so a missing B is a warning.
    const cropB = await pickSecondCrop(image, crop, curatedWindows, rnd)
    const b = cropB ? await buildVariant(image, cropB, dayHash(date, 72)) : null
    if (!cropB) {
      console.warn(`${date}  panorama ${panorama.id}: no second window found — reroll unavailable`)
    }

    const data = {
      panoramaId: panorama.id,
      recipe: PUZZLE_RECIPE,
      panoWidth: meta.width ?? 0,
      panoHeight: meta.height ?? 0,
      cropLeft: crop.left,
      cropTop: crop.top,
      cropSize: crop.size,
      cols: PUZZLE_COLS,
      rows: PUZZLE_ROWS,
      sheetSize: PUZZLE_SHEET_SIZE,
      mode: 'scatter',
      pieceCount: a.pieces.length,
      // Prisma 7 types `Bytes` as Uint8Array; a Node Buffer is one, but its
      // generic ArrayBufferLike does not satisfy the stricter signature.
      atlasA: new Uint8Array(a.webp),
      atlasAW: a.atlasW,
      atlasAH: a.atlasH,
      piecesA: JSON.stringify(a.pieces),
      cropLeftB: cropB?.left ?? null,
      cropTopB: cropB?.top ?? null,
      cropSizeB: cropB?.size ?? null,
      atlasB: b ? new Uint8Array(b.webp) : null,
      atlasBW: b?.atlasW ?? 0,
      atlasBH: b?.atlasH ?? 0,
      piecesB: b ? JSON.stringify(b.pieces) : '[]',
      // The old swap board's columns, cleared so a regenerated day cannot be
      // half one shape and half the other.
      permutation: '[]',
      imageBytes: null,
      generatedAt: new Date(),
    }

    await prisma.dailyPuzzle.upsert({
      where: { date },
      create: { date, ...data },
      update: data,
    })

    console.log(
      `${date}  panorama ${panorama.id} ("${panorama.name}")  ` +
        `A ${crop.left},${crop.top} ${crop.size}px interest ${crop.interest.toFixed(2)} ` +
        `${a.atlasW}x${a.atlasH} ${(a.webp.length / 1024).toFixed(0)} KB  ` +
        (b ? `B ${cropB!.left},${cropB!.top} ${(b.webp.length / 1024).toFixed(0)} KB  ` : 'B —  ') +
        `${curatedWindows.length ? 'curated' : 'auto'}`,
    )
    return
  }

  throw new Error(`${date}: could not find a usable panorama after ${MAX_PANORAMA_TRIES} tries`)
}

/**
 * Drop image bytes for days nobody can play any more.
 *
 * Only today's puzzle is ever served, and at roughly 300–450 KB a day for the
 * two atlases that is about 150 MB a year of BYTEA nobody reads. The rows stay:
 * the scoreboard, `User.puzzlesSolved` and every `PuzzleAttempt` are still real
 * history, and none of them touch the pixels.
 */
async function sweepOldImages(): Promise<void> {
  const cutoff = new Date()
  cutoff.setUTCDate(cutoff.getUTCDate() - IMAGE_RETENTION_DAYS)
  const cutoffKey = utcDayKey(cutoff)

  const { count } = await prisma.dailyPuzzle.updateMany({
    where: {
      date: { lt: cutoffKey },
      OR: [{ atlasA: { not: null } }, { atlasB: { not: null } }, { imageBytes: { not: null } }],
    },
    data: { atlasA: null, atlasB: null, imageBytes: null },
  })
  if (count > 0) console.log(`swept image bytes from ${count} puzzle(s) older than ${cutoffKey}`)
}

async function main() {
  const { dates, force } = parseArgs(process.argv.slice(2))
  for (const date of dates) {
    await generateFor(date, force)
  }
  await sweepOldImages()
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
