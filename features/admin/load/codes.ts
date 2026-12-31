import type { Prisma } from '@/lib/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import type { ListQuery } from '../useList'
import { pageOf, PAGE_ROWS, type Paged } from './paging'

/** used: a one-time code somebody has taken; off: an admin switched it off */
export type CodeState = 'active' | 'used' | 'expired' | 'off'

export interface PanelCode {
  id: number
  code: string
  /** one_time: whoever is first takes it; the other kind works once for everybody */
  once: boolean
  coins: number
  gems: number
  state: CodeState
  uses: number
  /** the newest ones */
  usedBy: { username: string; at: string }[]
  createdAt: string
  expiresAt: string | null
}

export interface CodesData extends Paged<PanelCode> {
  now: string
  active: number
}

const LAST_USES = 30

export async function loadCodes({ q, stan, strona }: ListQuery): Promise<CodesData> {
  const now = new Date()
  const live: Prisma.RedeemCodeWhereInput = { isActive: true, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }
  const filters: Record<string, Prisma.RedeemCodeWhereInput> = { aktywne: live, jednorazowe: { type: 'one_time' }, wielorazowe: { type: 'permanent' } }
  const where: Prisma.RedeemCodeWhereInput = { AND: [filters[stan] ?? {}, q ? { code: { contains: q, mode: 'insensitive' } } : {}] }
  const [total, all, active] = await Promise.all([prisma.redeemCode.count({ where }), prisma.redeemCode.count(), prisma.redeemCode.count({ where: live })])
  const page = pageOf(strona, total)
  const rows = await prisma.redeemCode.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: page.skip,
    take: PAGE_ROWS,
    select: {
      id: true, code: true, type: true, coins: true, gems: true, isActive: true, createdAt: true, expiresAt: true,
      _count: { select: { redemptions: true } },
      redemptions: { orderBy: { redeemedAt: 'desc' }, take: LAST_USES, select: { redeemedAt: true, user: { select: { username: true } } } },
    },
  })
  return {
    now: now.toISOString(),
    active,
    total,
    all,
    page: page.page,
    pages: page.pages,
    rows: rows.map(({ type, isActive, createdAt, expiresAt, _count, redemptions, ...code }) => ({
      ...code,
      once: type === 'one_time',
      state: type === 'one_time' && _count.redemptions > 0 ? 'used' : !isActive ? 'off' : expiresAt && expiresAt <= now ? 'expired' : 'active',
      uses: _count.redemptions,
      usedBy: redemptions.map((r) => ({ username: r.user.username, at: r.redeemedAt.toISOString() })),
      createdAt: createdAt.toISOString(),
      expiresAt: expiresAt?.toISOString() ?? null,
    })),
  }
}
