import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { isRoomType, type PanoramaHotspotDTO, type RoomType } from '@/lib/mapAreas'

export const dynamic = 'force-dynamic'

/**
 * One 360's labels.
 *
 * Split out of `/api/lern-map` rather than folded into it: the list route is
 * fetched once on page load and would otherwise carry every hotspot of every
 * panorama in the school to draw one sphere. This is fetched when a sphere is
 * opened, and again on every step of the walk.
 *
 * The walk arrows are not here. `/api/lern-map` already sent every visible
 * panorama, the stored PanoramaLink rows that still fit the plan, and the
 * wall-aware fallback arrows for the 360s without them (its `auto`, from
 * app/api/lern-map/_lib/autoArrows.ts), so the page builds the whole walk
 * graph itself (features/explore/walkGraph.ts) and draws the next arrows the
 * moment one is clicked, instead of waiting on this round trip before the
 * next sphere can start loading.
 *
 * Public for the same reason the map is (see `/api/lern-map`).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const panoramaId = Number(id)
  if (!Number.isInteger(panoramaId) || panoramaId <= 0) {
    return NextResponse.json({ error: 'Bad id' }, { status: 400 })
  }

  const panorama = await prisma.panorama.findFirst({
    where: { id: panoramaId, isActive: true, showInExplore: true },
    select: {
      id: true, name: true, description: true, building: true, floor: true,
      x: true, y: true, panoramaPath: true, northYaw: true,
      hotspots: {
        orderBy: { id: 'asc' },
        select: { id: true, yaw: true, pitch: true, name: true, description: true, roomType: true },
      },
    },
  })
  if (!panorama) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const hotspots: PanoramaHotspotDTO[] = panorama.hotspots.map((h) => ({
    ...h,
    roomType: (isRoomType(h.roomType) ? h.roomType : 'other') as RoomType,
  }))

  return NextResponse.json({
    panorama: {
      id: panorama.id,
      name: panorama.name,
      description: panorama.description,
      building: panorama.building,
      floor: panorama.floor,
      x: panorama.x,
      y: panorama.y,
      imageUrl: panorama.panoramaPath,
      northYaw: panorama.northYaw,
      hotspotCount: hotspots.length,
    },
    hotspots,
  })
}
