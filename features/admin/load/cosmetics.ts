import type { Prisma } from '@/lib/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { isRetired, loadSeasonIndex, seasonTag } from '@/lib/seasonItems'
import { getDailyRotation } from '@/lib/shopRotation'
import type { SeasonTag } from '@/lib/apiTypes'
import type { ListQuery } from '../useList'
import { pageOf, PAGE_ROWS, type Paged } from './paging'

export interface PanelCosmetic {
  id: number
  name: string
  description: string
  icon: string
  imageUrl: string | null
  category: string
  itemType: string
  rarity: string
  price: number
  currency: string
  titleEffect: string | null
  particleColor: string | null
  particleImageUrl: string | null
  isActive: boolean
  isPermanent: boolean
  isDailyFree: boolean
  isLimitedEdition: boolean
  limitedUntil: string | null
  /** The season it was made for, also when it stays after it. */
  season: SeasonTag | null
  keepAfterSeason: boolean
  sale: { percent: number; endsAt: string | null } | null
  /** On the rotating shelf today. */
  onShelf: boolean
}

export interface CosmeticsData extends Paged<PanelCosmetic> {
  now: string
  /** The filters of the seasons that things were made for. */
  seasons: { id: string; name: string }[]
}

/** `stan=sezon:<key>` */
const OF_SEASON = 'sezon:'

export async function loadCosmetics({ q, stan, typ, strona }: ListQuery): Promise<CosmeticsData> {
  const now = new Date()
  const [index, today, used] = await Promise.all([
    loadSeasonIndex(), getDailyRotation(now),
    prisma.shopItem.findMany({ where: { seasonKey: { not: null } }, distinct: ['seasonKey'], select: { seasonKey: true } }),
  ])
  const keys = used.flatMap((u) => u.seasonKey ?? [])
  const over = keys.filter((seasonKey) => isRetired({ seasonKey, keepAfterSeason: false }, index))

  const filters: Record<string, Prisma.ShopItemWhereInput> = {
    stała: { isPermanent: true, isLimitedEdition: false },
    rotacja: { isPermanent: false, isDailyFree: false, isLimitedEdition: false, OR: [{ seasonKey: null }, { keepAfterSeason: true }] },
    limitowane: { isLimitedEdition: true },
    przecena: { onSale: true, OR: [{ saleEndsAt: null }, { saleEndsAt: { gt: now } }] },
    zamknięte: { seasonKey: { in: over }, keepAfterSeason: false },
    wyłączone: { isActive: false },
  }
  const text = { contains: q, mode: 'insensitive' } as const
  const where: Prisma.ShopItemWhereInput = {
    AND: [
      stan.startsWith(OF_SEASON) ? { seasonKey: stan.slice(OF_SEASON.length) } : (filters[stan] ?? {}),
      typ ? { category: typ } : {},
      q ? { OR: [{ name: text }, { description: text }] } : {},
    ],
  }
  const [total, all] = await Promise.all([prisma.shopItem.count({ where }), prisma.shopItem.count()])
  const page = pageOf(strona, total)
  const rows = await prisma.shopItem.findMany({
    where,
    // Rewards of the classes are limited editions nobody buys, dozens of them: last.
    orderBy: [{ isLimitedEdition: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }],
    skip: page.skip,
    take: PAGE_ROWS,
    select: {
      id: true, name: true, description: true, icon: true, imageUrl: true, category: true, itemType: true, rarity: true, price: true, currency: true,
      titleEffect: true, particleColor: true, particleImageUrl: true, isActive: true, isPermanent: true, isDailyFree: true, isLimitedEdition: true, limitedUntil: true,
      seasonKey: true, keepAfterSeason: true, onSale: true, salePercent: true, saleEndsAt: true,
    },
  })
  const shelf = new Set(today.rotationIds)

  return {
    now: now.toISOString(),
    seasons: keys.map((key) => ({ id: `${OF_SEASON}${key}`, name: `Sezon: ${index.byKey.get(key)?.name || key}` })),
    total,
    all,
    page: page.page,
    pages: page.pages,
    rows: rows.map(({ limitedUntil, seasonKey, onSale, salePercent, saleEndsAt, ...item }) => ({
      ...item,
      limitedUntil: limitedUntil?.toISOString() ?? null,
      season: seasonTag({ seasonKey, keepAfterSeason: false }, index),
      sale: onSale && (!saleEndsAt || saleEndsAt > now) ? { percent: salePercent, endsAt: saleEndsAt?.toISOString() ?? null } : null,
      onShelf: shelf.has(item.id),
    })),
  }
}
