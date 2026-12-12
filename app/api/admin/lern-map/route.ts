import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminOrMod } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'
import { AREA_SHAPES, ROOM_TYPES } from '@/lib/mapAreas'
import { MAP_SIZE_PX } from '@/lib/constants'

export const dynamic = 'force-dynamic'

/**
 * Authoring the school map.
 *
 * Admins and moderators, the same audience as panorama editing and the walk
 * links ("Połączenia"), which proxy.ts already lets through to
 * /admin/lern-map. It used to answer a moderator with 403 here, so the page
 * the proxy opened for them stayed empty.
 *
 * The whole feature is gated on content nobody has written yet — roughly thirty
 * short Polish descriptions — so the editor's job is to make writing thirty of
 * them an evening rather than a project. That means: no separate "create area"
 * page, no modal stack, tap-place-name-save in one screen, and everything
 * editable in place.
 */

const areaSchema = z.object({
  building: z.string().min(1).max(16).default('WF-1'),
  floor: z.number().int().min(1).max(5),
  x: z.number().min(0).max(MAP_SIZE_PX),
  y: z.number().min(0).max(MAP_SIZE_PX),
  radius: z.number().min(15).max(400).default(60),
  shape: z.enum(AREA_SHAPES).default('circle'),
  // A box may be long and thin — a corridor is exactly that — so width and
  // height are independent and range wider than a circle's radius.
  width: z.number().min(20).max(1200).default(120),
  height: z.number().min(20).max(1200).default(120),
  panoramaId: z.number().int().positive().nullable().default(null),
  name: z.string().min(1).max(80),
  description: z.string().max(600).default(''),
  roomType: z.enum(ROOM_TYPES).default('other'),
  orderIndex: z.number().int().min(0).max(999).default(0),
  isPublished: z.boolean().default(false),
})

/** Everything, published or not — this is the admin view. */
export async function GET() {
  if (!(await requireAdminOrMod())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const areas = await prisma.mapArea.findMany({
    orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
  })
  return NextResponse.json({ areas })
}

export async function POST(request: Request) {
  if (!(await requireAdminOrMod())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const parsed = areaSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'INVALID_INPUT', issues: parsed.error.issues }, { status: 400 })
  }

  // New areas go on the end of the tour by default, so adding one never
  // silently reorders the walk somebody already arranged.
  const last = await prisma.mapArea.aggregate({ _max: { orderIndex: true } })
  const orderIndex = parsed.data.orderIndex || (last._max.orderIndex ?? 0) + 1

  const area = await prisma.mapArea.create({ data: { ...parsed.data, orderIndex } })
  return NextResponse.json({ area })
}

export async function PATCH(request: Request) {
  if (!(await requireAdminOrMod())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await request.json().catch(() => null)
  const parsed = z
    .object({ id: z.number().int().positive() })
    .and(areaSchema.partial())
    .safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'INVALID_INPUT', issues: parsed.error.issues }, { status: 400 })
  }

  const { id, ...data } = parsed.data
  try {
    const area = await prisma.mapArea.update({ where: { id }, data })
    return NextResponse.json({ area })
  } catch {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
  }
}

export async function DELETE(request: Request) {
  if (!(await requireAdminOrMod())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const parsed = z
    .object({ id: z.number().int().positive() })
    .safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })

  try {
    await prisma.mapArea.delete({ where: { id: parsed.data.id } })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
  }
}
