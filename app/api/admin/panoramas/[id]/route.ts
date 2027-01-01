import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireAdmin, requireAdminOrMod } from '@/lib/adminAuth'
import { buildingOf } from '@/lib/constants'
import { hasFloor } from '@/lib/mapCoverage'
import { brokenLinksOf } from '@/lib/panoramaLinks'

const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  building: z.enum(['WF-1', 'WF-2']).optional(),
  floor: z.number().int().min(1).max(5).optional(),
  x: z.number().finite().optional(),
  y: z.number().finite().optional(),
  isActive: z.boolean().optional(),
  validFloors: z.array(z.number().int().min(1).max(5)).optional(),
  /** Shown under the room name in Eksploruj. */
  description: z.string().max(600).optional(),
  /** Whether this 360 appears on the Eksploruj map — see lib/mapAreas.ts. */
  showInExplore: z.boolean().optional(),
  /**
   * Radians of yaw pointing at the top of the floor plan, or null to
   * un-calibrate. Optional by design: the walk arrows work without it, they
   * simply stay map-oriented instead of rotating with the camera.
   */
  northYaw: z.number().finite().min(-Math.PI * 2).max(Math.PI * 2).nullable().optional(),
})

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdminOrMod())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const { id } = await params
    const body = await request.json()
    const parsed = updateSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })

    const { validFloors, ...rest } = parsed.data
    if (rest.building !== undefined || rest.floor !== undefined) {
      const now = await prisma.panorama.findUnique({ where: { id: parseInt(id) }, select: { building: true, floor: true } })
      if (!now) return NextResponse.json({ error: 'Nie ma takiej panoramy' }, { status: 404 })
      if (!hasFloor(rest.building ?? buildingOf(now.building), rest.floor ?? now.floor)) {
        return NextResponse.json({ error: 'Ten budynek nie ma takiego piętra' }, { status: 400 })
      }
    }
    const panorama = await prisma.panorama.update({
      where: { id: parseInt(id) },
      data: {
        ...rest,
        ...(validFloors !== undefined ? { validFloors: JSON.stringify(validFloors) } : {}),
      },
    })
    /* A move can break walk links stored when the panorama stood elsewhere:
       a "walk" now between floors, or a line now through a wall. They are
       not deleted here (the admin decides, in Połączenia or from the
       editor's warning); Eksploruj already skips them (app/api/lern-map). */
    const moved = rest.x !== undefined || rest.y !== undefined || rest.floor !== undefined || rest.building !== undefined
    const brokenLinks = moved ? await brokenLinksOf(panorama.id) : []
    return NextResponse.json({ ...panorama, brokenLinks })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const { id } = await params
    await prisma.panorama.update({ where: { id: parseInt(id) }, data: { isActive: false } })
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
