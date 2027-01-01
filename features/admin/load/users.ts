import type { Prisma } from '@/lib/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { isConnected, presenceStore } from '@/lib/socket/presenceStore'
import type { ListQuery } from '../useList'
import { pageOf, PAGE_ROWS, type Paged } from './paging'

export interface PanelUser {
  id: number
  username: string
  displayName: string
  /** null for an account without one (a school account made through Librus) */
  email: string | null
  emailVerified: boolean
  /** the class they joined in the game, and what the school's account says */
  className: string | null
  school: { className: string | null; role: string } | null
  level: number
  coins: number
  gems: number
  games: number
  online: boolean
  lastActiveAt: string | null
  createdAt: string
  isAdmin: boolean
  isModerator: boolean
  isBanned: boolean
  banReason: string | null
  warnCount: number
  /** null when they may write in the chat */
  mutedUntil: string | null
  hasAvatar: boolean
  hasBanner: boolean
}

export interface UsersData extends Paged<PanelUser> {
  now: string
  /** accounts with an address, the ones POST /api/admin/notify-verify writes to */
  withEmail: number
}

function connectedIds(): number[] {
  const now = Date.now()
  return [...presenceStore().users].filter(([, seen]) => isConnected(seen, now)).map(([id]) => id)
}

/** Everybody who fits, whoever was here last on top. */
export async function loadUsers({ q, stan, strona }: ListQuery): Promise<UsersData> {
  const text = { contains: q, mode: 'insensitive' } as const
  const online = connectedIds()
  const where: Prisma.UserWhereInput = {
    ...(q && { OR: [{ username: text }, { displayName: text }, { email: text }, { clanMembership: { clan: { name: text } } }, { gorkaApiLink: { class: text } }] }),
    ...(stan === 'online' && { id: { in: online } }),
    ...(stan === 'zbanowani' && { isBanned: true }),
  }
  const [total, all, withEmail] = await Promise.all([prisma.user.count({ where }), prisma.user.count(), prisma.user.count({ where: { email: { not: null } } })])
  const page = pageOf(strona, total)
  const rows = await prisma.user.findMany({
    where,
    orderBy: [{ lastActiveAt: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }],
    skip: page.skip,
    take: PAGE_ROWS,
    select: {
      id: true, username: true, displayName: true, email: true, emailVerified: true, level: true, coins: true, gems: true, gamesPlayed: true,
      lastActiveAt: true, createdAt: true, isAdmin: true, isModerator: true, isBanned: true, banReason: true, warnCount: true, mutedUntil: true,
      avatarUrl: true, bannerUrl: true,
      clanMembership: { select: { clan: { select: { name: true } } } },
      gorkaApiLink: { select: { class: true, role: true } },
    },
  })
  const now = new Date()
  const here = new Set(online)
  return {
    now: now.toISOString(),
    total,
    all,
    withEmail,
    page: page.page,
    pages: page.pages,
    rows: rows.map(({ clanMembership, gorkaApiLink, gamesPlayed, avatarUrl, bannerUrl, lastActiveAt, createdAt, mutedUntil, ...u }) => ({
      ...u,
      games: gamesPlayed,
      className: clanMembership?.clan.name ?? null,
      school: gorkaApiLink && { className: gorkaApiLink.class, role: gorkaApiLink.role },
      online: here.has(u.id),
      lastActiveAt: lastActiveAt?.toISOString() ?? null,
      createdAt: createdAt.toISOString(),
      mutedUntil: mutedUntil && mutedUntil > now ? mutedUntil.toISOString() : null,
      hasAvatar: !!avatarUrl,
      hasBanner: !!bannerUrl,
    })),
  }
}
