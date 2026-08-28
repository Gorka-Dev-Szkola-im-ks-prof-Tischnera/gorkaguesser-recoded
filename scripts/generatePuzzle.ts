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
  buildScrambledSheet,
} from '../lib/panoramaImage'
import {
  PUZZLE_COLS,
  PUZZLE_ROWS,
  PUZZLE_SHEET_SIZE,
  PUZZLE_CROP_SIZE,
} from '../lib/puzzle'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter })

/** How many panoramas to try before giving up on a day. */
const MAX_PANORAMA_TRIES = 8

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
    console.log(`${date}  already generated (panorama ${existing.panoramaId}) — skipping`)
    return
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

    const crop = curated.length
      ? (() => {
          const c = curated[Math.floor(rnd() * curated.length) % curated.length]
          return { left: c.cropLeft, top: c.cropTop, size: c.cropSize, interest: 1 }
        })()
      : await pickInterestingCrop(image, { size: PUZZLE_CROP_SIZE, random: rnd })

    if (!crop) {
      console.warn(`${date}  panorama ${panorama.id} ("${panorama.name}") was flat everywhere — trying another`)
      continue
    }

    const { jpeg, permutation } = await buildScrambledSheet(
      image,
      crop,
      PUZZLE_COLS,
      PUZZLE_ROWS,
      PUZZLE_SHEET_SIZE,
      rnd,
    )

    const data = {
      panoramaId: panorama.id,
      cropLeft: crop.left,
      cropTop: crop.top,
      cropSize: crop.size,
      cols: PUZZLE_COLS,
      rows: PUZZLE_ROWS,
      sheetSize: PUZZLE_SHEET_SIZE,
      permutation: JSON.stringify(permutation),
      // Prisma 7 types `Bytes` as Uint8Array; a Node Buffer is one, but its
      // generic ArrayBufferLike does not satisfy the stricter signature.
      imageBytes: new Uint8Array(jpeg),
      generatedAt: new Date(),
    }

    await prisma.dailyPuzzle.upsert({
      where: { date },
      create: { date, ...data },
      update: data,
    })

    console.log(
      `${date}  panorama ${panorama.id} ("${panorama.name}")  crop ${crop.left},${crop.top} ${crop.size}px  ` +
        `interest ${crop.interest.toFixed(2)}  ${(jpeg.length / 1024).toFixed(0)} KB  ` +
        `${curated.length ? 'curated' : 'auto'}`,
    )
    return
  }

  throw new Error(`${date}: could not find a usable panorama after ${MAX_PANORAMA_TRIES} tries`)
}

async function main() {
  const { dates, force } = parseArgs(process.argv.slice(2))
  for (const date of dates) {
    await generateFor(date, force)
  }
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
