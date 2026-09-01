import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'
import { ROOM_TYPES } from '@/lib/mapAreas'

export const dynamic = 'force-dynamic'

/**
 * Labels inside a 360.
 *
 * Authored from the sphere, not from a form: an admin looks at a door, taps
 * "Dodaj etykietę", and types what is behind it. That is why the payload is a
 * direction rather than a position — `yaw` and `pitch` in radians, exactly what
 * photo-sphere-viewer reports from a click and anchors a marker to.
 *
 * Admin-only. `/api/admin` is in `ADMIN_PATHS` (proxy.ts), and `requireAdmin()`
 * re-checks the database rather than trusting the JWT, so a demoted account
 * cannot keep writing with an old token.
 */

const bodySchema = z.object({
  // A full turn is 2π; anything outside ±2π is a client bug, not a direction.
  yaw: z.number().finite().min(-Math.PI * 2).max(Math.PI * 2),
  // Pitch is straight down to straight up, and nothing else exists.
  pitch: z.number().finite().min(-Math.PI / 2).max(Math.PI / 2),
  name: z.string().min(1).max(80),
  description: z.string().max(600).default(''),
  roomType: z.enum(ROOM_TYPES).default('other'),
})

async function panoramaIdFrom(params: Promise<{ id: string }>): Promise<number | null> {
  const { id } = await params
  const n = Number(id)
  return Number.isInteger(n) && n > 0 ? n : null
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const panoramaId = await panoramaIdFrom(params)
  if (panoramaId === null) return NextResponse.json({ error: 'Bad id' }, { status: 400 })

  const hotspots = await prisma.panoramaHotspot.findMany({
    where: { panoramaId },
    orderBy: { id: 'asc' },
  })
  return NextResponse.json({ hotspots })
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const panoramaId = await panoramaIdFrom(params)
  if (panoramaId === null) return NextResponse.json({ error: 'Bad id' }, { status: 400 })

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'INVALID_INPUT', issues: parsed.error.issues }, { status: 400 })
  }

  // Checked rather than left to the foreign key, so a bad id is a 404 with a
  // readable message instead of a Prisma constraint error surfacing as a 500.
  const exists = await prisma.panorama.findUnique({ where: { id: panoramaId }, select: { id: true } })
  if (!exists) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })

  const hotspot = await prisma.panoramaHotspot.create({
    data: { panoramaId, ...parsed.data },
  })
  return NextResponse.json({ hotspot })
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const panoramaId = await panoramaIdFrom(params)
  if (panoramaId === null) return NextResponse.json({ error: 'Bad id' }, { status: 400 })

  const parsed = z
    .object({ id: z.number().int().positive() })
    .and(bodySchema.partial())
    .safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'INVALID_INPUT', issues: parsed.error.issues }, { status: 400 })
  }

  const { id, ...data } = parsed.data
  // `panoramaId` in the where as well as `id`: the route is scoped to one
  // panorama, so editing another one's hotspot through it must not work.
  const { count } = await prisma.panoramaHotspot.updateMany({
    where: { id, panoramaId },
    data,
  })
  if (count === 0) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })

  const hotspot = await prisma.panoramaHotspot.findUnique({ where: { id } })
  return NextResponse.json({ hotspot })
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const panoramaId = await panoramaIdFrom(params)
  if (panoramaId === null) return NextResponse.json({ error: 'Bad id' }, { status: 400 })

  const parsed = z
    .object({ id: z.number().int().positive() })
    .safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })

  const { count } = await prisma.panoramaHotspot.deleteMany({
    where: { id: parsed.data.id, panoramaId },
  })
  if (count === 0) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
