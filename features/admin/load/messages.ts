import type { Prisma } from '@/lib/generated/prisma/client'
import { CONTACT_CATEGORY_SLUGS, DEFAULT_CONTACT_CATEGORY, parseContactCategory, type ContactCategory } from '@/app/(app)/contact/categories'
import { prisma } from '@/lib/prisma'
import type { ListQuery } from '../useList'
import { pageOf, PAGE_ROWS, type Paged } from './paging'

export interface PanelThread {
  id: number
  subject: string
  category: ContactCategory
  /** open | solved | closed */
  status: string
  /** A nick, or the name a guest gave. */
  who: string
  guest: boolean
  updatedAt: string
  last: { body: string; byStaff: boolean } | null
}

export interface MessagesData extends Paged<PanelThread> {
  now: string
  open: number
  /** how many of each kind the chosen filter has */
  kinds: Record<ContactCategory, number>
}

export async function loadMessages({ q, stan, typ, strona }: ListQuery): Promise<MessagesData> {
  const text = { contains: q, mode: 'insensitive' } as const
  const kind = parseContactCategory(typ)
  const state: Prisma.ContactThreadWhereInput = stan === 'wszystkie' ? {} : { status: 'open' }
  const where: Prisma.ContactThreadWhereInput = {
    ...state,
    ...(kind && { category: kind }),
    ...(q && { OR: [{ subject: text }, { user: { username: text } }, { guestName: text }, { guestEmail: text }, { messages: { some: { body: text } } }] }),
  }
  const [total, all, open, kinds] = await Promise.all([
    prisma.contactThread.count({ where }),
    prisma.contactThread.count(),
    prisma.contactThread.count({ where: { status: 'open' } }),
    prisma.contactThread.groupBy({ by: ['category'], where: state, _count: { _all: true } }),
  ])
  const page = pageOf(strona, total)
  const rows = await prisma.contactThread.findMany({
    where,
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    skip: page.skip,
    take: PAGE_ROWS,
    select: {
      id: true, subject: true, category: true, status: true, guestName: true, updatedAt: true,
      user: { select: { username: true } },
      messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { body: true, isAdmin: true } },
    },
  })
  const kindOf = (stored: string) => parseContactCategory(stored) ?? DEFAULT_CONTACT_CATEGORY
  const howMany = (slug: ContactCategory) => kinds.reduce((sum, k) => (kindOf(k.category) === slug ? sum + k._count._all : sum), 0)
  return {
    now: new Date().toISOString(),
    open,
    kinds: Object.fromEntries(CONTACT_CATEGORY_SLUGS.map((slug) => [slug, howMany(slug)])) as Record<ContactCategory, number>,
    total,
    all,
    page: page.page,
    pages: page.pages,
    rows: rows.map(({ category, guestName, updatedAt, user, messages, ...t }) => ({
      ...t,
      category: kindOf(category),
      who: user?.username ?? guestName ?? 'Gość',
      guest: !user,
      updatedAt: updatedAt.toISOString(),
      last: messages[0] ? { body: messages[0].body.slice(0, 200), byStaff: messages[0].isAdmin } : null,
    })),
  }
}
