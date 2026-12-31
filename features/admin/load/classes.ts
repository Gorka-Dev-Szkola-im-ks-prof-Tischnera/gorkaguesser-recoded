import { clanSeasonTotals, CLAN_TIER_POINTS, currentClanSeason } from '@/lib/clans'
import { prisma } from '@/lib/prisma'

export interface PanelClass {
  id: number
  slug: string
  name: string
  color: string
  motto: string
  isActive: boolean
  members: number
  /** in the running season of the classes */
  points: number
  /** rewards of its pass that exist, of `tiers` that should */
  rewards: number
}

export interface ClassesData {
  /** seasons of the classes have numbers of their own */
  season: number
  tiers: number
  rows: PanelClass[]
}

/** Every class, the put away ones last. A school has some forty of them, so they all fit on one page. */
export async function loadClasses(): Promise<ClassesData> {
  const season = await currentClanSeason()
  const [classes, points] = await Promise.all([
    prisma.clan.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      select: { id: true, slug: true, name: true, color: true, motto: true, isActive: true, _count: { select: { rewards: true, members: true } } },
    }),
    clanSeasonTotals(season),
  ])
  return { season, tiers: CLAN_TIER_POINTS.length, rows: classes.map(({ _count, ...c }) => ({ ...c, ..._count, points: points.get(c.id) ?? 0 })) }
}
