import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import {
  isAreaShape,
  isRoomType,
  type ExplorePanoramaDTO,
  type MapAreaDTO,
  type RoomType,
} from '@/lib/mapAreas'

export const dynamic = 'force-dynamic'

/**
 * Everything Eksploruj draws: the described areas and the 360s.
 *
 * Public, and deliberately so: the audience is a new student who has no account
 * yet and is trying to find their form room. Gating that behind a sign-up is the
 * opposite of what the feature is for. `/lern-map` and this route are both in
 * `PUBLIC_PATHS` in proxy.ts.
 *
 * Only published areas are served, so an area with a half-written description
 * never reaches anyone. Panoramas have no such gate — an unnamed 360 is still a
 * useful place to stand — but they must be active, placed on the plan, and not
 * switched out of Eksploruj.
 *
 * ── On publishing exact coordinates ────────────────────────────────────────
 * These x/y values are the answers to game rounds. That is fine now and was not
 * before: a round no longer tells the client which panorama it is showing, so
 * there is nothing to look up here. See lib/panoramaToken.ts.
 */
export async function GET() {
  const [areas, panoramas] = await Promise.all([
    prisma.mapArea.findMany({
      where: { isPublished: true },
      orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
      select: {
        id: true, building: true, floor: true, x: true, y: true, radius: true,
        shape: true, width: true, height: true, panoramaId: true,
        name: true, description: true, roomType: true, orderIndex: true,
      },
    }),
    prisma.panorama.findMany({
      // `x = 0 AND y = 0` is the sentinel for "not positioned on the plan yet",
      // and an unplaced panorama has nowhere to draw a pin.
      where: { isActive: true, showInExplore: true, NOT: { AND: [{ x: 0 }, { y: 0 }] } },
      orderBy: [{ building: 'asc' }, { floor: 'asc' }, { id: 'asc' }],
      select: {
        id: true, name: true, description: true, building: true, floor: true,
        x: true, y: true, panoramaPath: true, northYaw: true,
        _count: { select: { hotspots: true } },
      },
    }),
  ])

  const areaDto: MapAreaDTO[] = areas.map((a) => ({
    ...a,
    // Both columns are bare Strings — this repo has no Prisma enums — so an
    // unknown value from a hand-edited row degrades rather than breaking the
    // marker lookup on the client.
    roomType: (isRoomType(a.roomType) ? a.roomType : 'other') as RoomType,
    shape: isAreaShape(a.shape) ? a.shape : 'circle',
    isPublished: true,
  }))

  const panoramaDto: ExplorePanoramaDTO[] = panoramas.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    building: p.building,
    floor: p.floor,
    x: p.x,
    y: p.y,
    // The real path, unlike in a game round. This is the one surface that is
    // meant to tell you where a photo was taken.
    imageUrl: p.panoramaPath,
    northYaw: p.northYaw,
    hotspotCount: p._count.hotspots,
  }))

  return NextResponse.json({
    areas: areaDto,
    panoramas: panoramaDto,
    /** The tour is just the areas in `orderIndex` order — no second model. */
    tourLength: areaDto.length,
  })
}
