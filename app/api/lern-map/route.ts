import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import {
  isAreaShape,
  isRoomType,
  type ExplorePanoramaDTO,
  type MapAreaDTO,
  type RoomType,
} from '@/lib/mapAreas'
import { isLinkKind, isPlaced } from '@/lib/panoramaLinkTypes'
import { storedLinkHolds } from '@/lib/panoramaLinks'
import type { LernMapResponse, WalkLinkRow } from '@/features/explore/exploreTypes'
import { autoArrows } from './_lib/autoArrows'

export const dynamic = 'force-dynamic'

/**
 * Everything Eksploruj draws: the described areas, the 360s and the walk
 * between them.
 *
 * Public, and deliberately so: the audience is a new student who has no account
 * yet and is trying to find their form room. Gating that behind a sign-up is the
 * opposite of what the feature is for. `/lern-map` and this route are both in
 * `PUBLIC_PATHS` in proxy.ts.
 *
 * Only published areas are served, so an area with a half-written description
 * never reaches anyone. Panoramas have no such gate (an unnamed 360 is still a
 * useful place to stand) but they must be active, placed on the plan, and not
 * switched out of Eksploruj.
 *
 * ── The walk ───────────────────────────────────────────────────────────────
 * `links` are the stored `PanoramaLink` rows whose two ends are both visible
 * here and that still pass the plan rules (lib/panoramaLinks.ts
 * storedLinkHolds): a panorama moved after its links were drawn can leave a
 * "walk" between floors or a line through a wall, and such a row is skipped
 * rather than walked. The 360 then falls back to automatic arrows until the
 * link is fixed in Połączenia. The page turns the rows into arrows itself
 * (linkArrowsFrom), and plans routes over the same graph, so a step never
 * waits on a round trip.
 *
 * `auto` is the fallback for a 360 that has no stored link to a visible 360:
 * the old nearest-per-direction arrows, minus every candidate whose straight
 * line crosses a wall on the plan, plus a stairs arrow where the generator
 * pairs two floors at a stairwell. Every automatic arrow also gets its way
 * back, which at a linked 360 is a row marked `back` (the one automatic arrow
 * drawn next to stored links). That needs the 100 KB wall geometry, so it is
 * worked out here and cached per process until the inputs change.
 *
 * ── On publishing exact coordinates ────────────────────────────────────────
 * These x/y values are the answers to game rounds. That is fine now and was not
 * before: a round no longer tells the client which panorama it is showing, so
 * there is nothing to look up here. See lib/panoramaToken.ts.
 */
export async function GET() {
  const [areas, panoramas, links] = await Promise.all([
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
      // and an unplaced panorama has nowhere to draw a pin. The seed's 0.5,0.5
      // placeholder is caught by `isPlaced` below.
      where: { isActive: true, showInExplore: true, NOT: { AND: [{ x: 0 }, { y: 0 }] } },
      orderBy: [{ building: 'asc' }, { floor: 'asc' }, { id: 'asc' }],
      select: {
        id: true, name: true, description: true, building: true, floor: true,
        x: true, y: true, panoramaPath: true, northYaw: true,
        _count: { select: { hotspots: true } },
      },
    }),
    prisma.panoramaLink.findMany({
      where: {
        from: { isActive: true, showInExplore: true },
        to: { isActive: true, showInExplore: true },
      },
      orderBy: { id: 'asc' },
      select: {
        id: true, fromId: true, toId: true, kind: true, label: true, labelBack: true,
        yaw: true, pitch: true, yawBack: true, pitchBack: true, bidirectional: true,
        forceReason: true,
      },
    }),
  ])

  const areaDto: MapAreaDTO[] = areas.map((a) => ({
    ...a,
    // Both columns are bare Strings (this repo has no Prisma enums), so an
    // unknown value from a hand-edited row degrades rather than breaking the
    // marker lookup on the client.
    roomType: (isRoomType(a.roomType) ? a.roomType : 'other') as RoomType,
    shape: isAreaShape(a.shape) ? a.shape : 'circle',
    isPublished: true,
  }))

  const panoramaDto: ExplorePanoramaDTO[] = panoramas.filter(isPlaced).map((p) => ({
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

  const byId = new Map(panoramaDto.map((p) => [p.id, p]))
  const walkLinks: WalkLinkRow[] = links
    .filter((l) => {
      const from = byId.get(l.fromId)
      const to = byId.get(l.toId)
      return from !== undefined && to !== undefined && storedLinkHolds(l, from, to).ok
    })
    // Field by field: the kept-on-purpose reason (forceReason) is admin text
    // and does not go out.
    .map((l) => ({
      id: l.id,
      fromId: l.fromId,
      toId: l.toId,
      kind: isLinkKind(l.kind) ? l.kind : 'walk',
      label: l.label,
      labelBack: l.labelBack,
      yaw: l.yaw,
      pitch: l.pitch,
      yawBack: l.yawBack,
      pitchBack: l.pitchBack,
      bidirectional: l.bidirectional,
    }))

  const body: LernMapResponse = {
    areas: areaDto,
    panoramas: panoramaDto,
    /** The tour is just the areas in `orderIndex` order, no second model. */
    tourLength: areaDto.length,
    links: walkLinks,
    auto: autoArrows(panoramaDto, walkLinks, areaDto),
  }
  return NextResponse.json(body)
}
