import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { isRoomType, type MapAreaDTO, type RoomType } from '@/lib/mapAreas'

export const dynamic = 'force-dynamic'

/**
 * The published areas of the school map.
 *
 * Public, and deliberately so: the audience is a new student who has no account
 * yet and is trying to find their form room. Gating that behind a sign-up is the
 * opposite of what the feature is for. `/lern-map` and this route are both in
 * `PUBLIC_PATHS` in proxy.ts.
 *
 * Only published rows are served, so an area with a half-written description
 * never reaches anyone.
 */
export async function GET() {
  const areas = await prisma.mapArea.findMany({
    where: { isPublished: true },
    orderBy: [{ orderIndex: 'asc' }, { id: 'asc' }],
    select: {
      id: true, building: true, floor: true, x: true, y: true, radius: true,
      name: true, description: true, roomType: true, orderIndex: true,
    },
  })

  const dto: MapAreaDTO[] = areas.map((a) => ({
    ...a,
    // The column is a bare String — this repo has no Prisma enums — so an
    // unknown value from a hand-edited row degrades to 'other' rather than
    // breaking the marker lookup on the client.
    roomType: (isRoomType(a.roomType) ? a.roomType : 'other') as RoomType,
    isPublished: true,
  }))

  return NextResponse.json({
    areas: dto,
    /** The tour is just these areas in `orderIndex` order — no second model. */
    tourLength: dto.length,
  })
}
