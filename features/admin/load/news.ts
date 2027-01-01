import { prisma } from '@/lib/prisma'
import type { ListQuery } from '../useList'
import { pageOf, type Paged } from './paging'

const ROWS = 20
/** How many people a search for a recipient offers. */
const PEOPLE = 6

export interface PanelNews {
  id: number
  title: string
  body: string
  author: string
  createdAt: string
}

export interface NewsData extends Paged<PanelNews> {
  now: string
  accounts: number
  /** whom the search for a recipient found */
  people: { id: number; username: string; email: string }[]
}

/** The announcements that went out, and `q` as a search for somebody to write an e-mail to. */
export async function loadNews({ q, strona }: ListQuery): Promise<NewsData> {
  const text = { contains: q, mode: 'insensitive' } as const
  const [total, accounts, found] = await Promise.all([
    prisma.announcement.count(),
    prisma.user.count(),
    // Only those a mail can reach: an account may have no address.
    q ? prisma.user.findMany({ where: { email: { not: null }, OR: [{ username: text }, { email: text }] }, orderBy: { username: 'asc' }, take: PEOPLE, select: { id: true, username: true, email: true } }) : [],
  ])
  const page = pageOf(strona, total, ROWS)
  const rows = await prisma.announcement.findMany({
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: page.skip,
    take: ROWS,
    select: { id: true, title: true, body: true, createdAt: true, author: { select: { username: true } } },
  })
  return {
    now: new Date().toISOString(),
    accounts,
    people: found.flatMap(({ email, ...person }) => (email ? [{ ...person, email }] : [])),
    total,
    all: total,
    page: page.page,
    pages: page.pages,
    rows: rows.map((n) => ({ ...n, author: n.author.username, createdAt: n.createdAt.toISOString() })),
  }
}
