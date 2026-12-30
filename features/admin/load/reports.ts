import type { Prisma } from '@/lib/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import type { Target } from '@/features/moderation/PlayerActions'
import type { ListQuery } from '../useList'
import { pageOf, PAGE_ROWS, type Paged } from './paging'

/** valid: it was right; false: it was not, and whoever sent it hears that */
export type ReportState = 'pending' | 'valid' | 'false'

export interface PanelReport {
  id: number
  /** an id of REPORT_REASONS */
  reason: string
  details: string | null
  state: ReportState
  createdAt: string
  /** Who sent it, and how their reports turned out so far. */
  by: { username: string; good: number; bad: number }
  about: Target
  reviewedBy: string | null
}

export interface ReportsData extends Paged<PanelReport> {
  now: string
  pending: number
}

export async function loadReports({ q, stan, strona }: ListQuery): Promise<ReportsData> {
  const now = new Date()
  const text = { contains: q, mode: 'insensitive' } as const
  const where: Prisma.ReportWhereInput = {
    ...(stan !== 'wszystkie' && { status: 'pending' }),
    ...(q && { OR: [{ reporter: { username: text } }, { reported: { username: text } }] }),
  }
  const [total, all, pending] = await Promise.all([prisma.report.count({ where }), prisma.report.count(), prisma.report.count({ where: { status: 'pending' } })])
  const page = pageOf(strona, total)
  const rows = await prisma.report.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: page.skip,
    take: PAGE_ROWS,
    select: {
      id: true, reason: true, details: true, status: true, createdAt: true, reporterId: true,
      reporter: { select: { username: true } },
      reported: { select: { id: true, username: true, isAdmin: true, isModerator: true, isBanned: true, banReason: true, warnCount: true, mutedUntil: true, avatarUrl: true, bannerUrl: true } },
      reviewedBy: { select: { username: true } },
    },
  })
  const turned = await prisma.report.groupBy({ by: ['reporterId', 'status'], where: { reporterId: { in: rows.map((r) => r.reporterId) }, status: { not: 'pending' } }, _count: { _all: true } })
  const howMany = (id: number, status: ReportState) => turned.find((t) => t.reporterId === id && t.status === status)?._count._all ?? 0

  return {
    now: now.toISOString(),
    pending,
    total,
    all,
    page: page.page,
    pages: page.pages,
    rows: rows.map(({ status, createdAt, reporterId, reporter, reported: { avatarUrl, bannerUrl, mutedUntil, ...reported }, reviewedBy, ...r }) => ({
      ...r,
      state: status === 'valid' || status === 'false' ? status : 'pending',
      createdAt: createdAt.toISOString(),
      by: { username: reporter.username, good: howMany(reporterId, 'valid'), bad: howMany(reporterId, 'false') },
      about: { ...reported, mutedUntil: mutedUntil && mutedUntil > now ? mutedUntil.toISOString() : null, hasAvatar: !!avatarUrl, hasBanner: !!bannerUrl },
      reviewedBy: reviewedBy?.username ?? null,
    })),
  }
}
