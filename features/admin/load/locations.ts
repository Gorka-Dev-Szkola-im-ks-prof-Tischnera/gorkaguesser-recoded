import type { Prisma } from '@/lib/generated/prisma/client'
import { buildingOf, FLOORS, type Building, type Floor } from '@/lib/constants'
import { prisma } from '@/lib/prisma'
import type { ListQuery } from '../useList'
import { pageOf, PAGE_ROWS, type Paged } from './paging'

/** pending: a player sent it and nobody has looked yet; rejected ones no longer have their photo */
export type LocationState = 'visible' | 'hidden' | 'pending' | 'rejected'

export interface PanelLocation {
  id: number
  name: string
  building: Building
  floor: Floor
  x: number
  y: number
  /** other floors where the pin counts too */
  also: Floor[]
  state: LocationState
  /** who sent it, null for one from before accounts */
  by: string | null
  createdAt: string
  /** what they wrote to it */
  notes: string | null
  rejectionReason: string | null
  /** rounds played with it, and the average score, null before the first one */
  plays: number
  average: number | null
}

export interface LocationsData extends Paged<PanelLocation> {
  now: string
  pending: number
}

const isFloor = (n: unknown): n is Floor => FLOORS.includes(n as Floor)

/** Panorama.validFloors is a list as text, "[]" when only its own floor counts. */
function otherFloors(stored: string, own: number): Floor[] {
  try {
    const list: unknown = JSON.parse(stored)
    return Array.isArray(list) ? list.filter(isFloor).filter((f) => f !== own) : []
  } catch {
    return []
  }
}

const FILTERS: Record<string, Prisma.PanoramaWhereInput> = {
  widoczne: { status: 'approved', isActive: true },
  ukryte: { status: { not: 'pending' }, isActive: false },
  sprawdź: { status: 'pending' },
}

export async function loadLocations({ q, stan, strona }: ListQuery): Promise<LocationsData> {
  const text = { contains: q, mode: 'insensitive' } as const
  const where: Prisma.PanoramaWhereInput = { ...FILTERS[stan], ...(q && { OR: [{ name: text }, { uploadedBy: { username: text } }] }) }
  const [total, all, pending] = await Promise.all([
    prisma.panorama.count({ where }), prisma.panorama.count(), prisma.panorama.count({ where: FILTERS.sprawdź }),
  ])
  const page = pageOf(strona, total)
  const rows = await prisma.panorama.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: page.skip,
    take: PAGE_ROWS,
    select: {
      id: true, name: true, building: true, floor: true, x: true, y: true, validFloors: true, isActive: true, status: true, notes: true, rejectionReason: true, createdAt: true,
      uploadedBy: { select: { username: true } },
    },
  })
  const played = await prisma.gameRound.groupBy({ by: ['panoramaId'], where: { panoramaId: { in: rows.map((r) => r.id) } }, _count: { _all: true }, _avg: { score: true } })
  const stats = new Map(played.map((p) => [p.panoramaId, p]))

  return {
    now: new Date().toISOString(),
    pending,
    total,
    all,
    page: page.page,
    pages: page.pages,
    rows: rows.map(({ validFloors, isActive, status, uploadedBy, createdAt, floor, building, ...r }) => ({
      ...r,
      building: buildingOf(building),
      floor: isFloor(floor) ? floor : 1,
      also: otherFloors(validFloors, floor),
      state: status === 'pending' ? 'pending' : isActive ? 'visible' : status === 'rejected' ? 'rejected' : 'hidden',
      by: uploadedBy?.username ?? null,
      createdAt: createdAt.toISOString(),
      plays: stats.get(r.id)?._count._all ?? 0,
      average: stats.get(r.id)?._avg.score ?? null,
    })),
  }
}
