import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import {
  neighboursOf,
  isRoomType,
  type ExploreNeighbourDTO,
  type PanoramaHotspotDTO,
  type RoomType,
} from '@/lib/mapAreas'

export const dynamic = 'force-dynamic'

/**
 * One 360's labels and its walkable neighbours.
 *
 * Split out of `/api/lern-map` rather than folded into it: the list route is
 * fetched once on page load and would otherwise carry every hotspot of every
 * panorama in the school to draw one sphere. This is fetched when a pin is
 * tapped, and again on every step of the walk.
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

  // Only what is on this floor of this building can be a neighbour, so the
  // query is small and the distance maths stays in `neighboursOf`.
  const sameFloor = await prisma.panorama.findMany({
    where: {
      isActive: true,
      showInExplore: true,
      building: panorama.building,
      floor: panorama.floor,
      NOT: { AND: [{ x: 0 }, { y: 0 }] },
    },
    select: { id: true, name: true, building: true, floor: true, x: true, y: true },
  })

  const hotspots: PanoramaHotspotDTO[] = panorama.hotspots.map((h) => ({
    ...h,
    roomType: (isRoomType(h.roomType) ? h.roomType : 'other') as RoomType,
  }))

  const neighbours: ExploreNeighbourDTO[] = neighboursOf(panorama, sameFloor)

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
    neighbours,
  })
}
