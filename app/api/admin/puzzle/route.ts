import { NextResponse } from 'next/server'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { z } from 'zod'
import { requireAdmin } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'
import { utcDayKey } from '@/lib/dayUtils'

const exec = promisify(execFile)

export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  /** "YYYY-MM-DD" UTC. Defaults to today. */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  /** Days to generate ahead of `date`, so a week can be built in one press. */
  ahead: z.number().int().min(0).max(30).optional(),
  force: z.boolean().optional(),
})

/**
 * Generate (or regenerate) a daily puzzle.
 *
 * The crop is chosen by a heuristic, and a heuristic will occasionally pick a
 * stretch of blank wall — so somebody has to be able to press "again" without a
 * shell. That is what this is for. The permanent fix is a `PuzzleCrop` row
 * naming a good window for that panorama, which the generator always prefers.
 *
 * Shells out to the same script the cron runs rather than duplicating it: the
 * generator decodes multi-megapixel panoramas through libvips, which server.ts
 * pins to a single worker, so it must not run inside the request process.
 */
export async function POST(request: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  let body: z.infer<typeof bodySchema>
  try {
    body = bodySchema.parse(await request.json())
  } catch {
    return NextResponse.json({ error: 'Body: { date?, ahead?, force? }' }, { status: 400 })
  }

  const date = body.date ?? utcDayKey()
  const args = ['tsx', 'scripts/generatePuzzle.ts', date]
  if (body.force) args.push('--force')
  if (body.ahead) args.push('--ahead', String(body.ahead))

  try {
    const { stdout, stderr } = await exec('npx', args, {
      env: process.env,
      cwd: process.cwd(),
      maxBuffer: 8 * 1024 * 1024,
    })
    return NextResponse.json({
      ok: true,
      output: [stdout, stderr].filter(Boolean).join('\n').trim(),
    })
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message?: string }
    return NextResponse.json(
      { ok: false, output: [e.stdout, e.stderr, e.message].filter(Boolean).join('\n').trim() },
      { status: 500 },
    )
  }
}

/** What is already generated, so the admin panel can show a week at a glance. */
export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const rows = await prisma.dailyPuzzle.findMany({
    orderBy: { date: 'desc' },
    take: 14,
    select: {
      date: true,
      panoramaId: true,
      generatedAt: true,
      cropLeft: true,
      cropTop: true,
      cropSize: true,
      recipe: true,
      panorama: { select: { name: true, floor: true, building: true } },
      _count: { select: { attempts: true } },
    },
  })

  return NextResponse.json({
    today: utcDayKey(),
    puzzles: rows.map((r) => ({
      date: r.date,
      panoramaId: r.panoramaId,
      panoramaName: r.panorama.name,
      floor: r.panorama.floor,
      building: r.panorama.building,
      crop: { left: r.cropLeft, top: r.cropTop, size: r.cropSize },
      // Below PUZZLE_RECIPE means the day was cut by an older generator; the
      // nightly run rebuilds it unless somebody has already played it.
      recipe: r.recipe,
      generated: r.generatedAt !== null,
      attempts: r._count.attempts,
    })),
  })
}
