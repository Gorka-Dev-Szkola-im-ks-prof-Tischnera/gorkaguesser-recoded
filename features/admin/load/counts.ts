import { prisma } from '@/lib/prisma'
import type { TabId } from '../tabs'
import { settle } from './settle'

/** The red numbers next to the tabs: what waits for a person. */
export async function panelCounts(isAdmin: boolean): Promise<Partial<Record<TabId, number>>> {
  const got = await settle('counts', () => Promise.all([
    isAdmin ? prisma.coinOrder.count({ where: { status: 'new' } }) : 0,
    prisma.report.count({ where: { status: 'pending' } }),
    prisma.contactThread.count({ where: { status: 'open' } }),
  ]))
  if (!got.ok) return {}
  const [monety, zgłoszenia, wiadomości] = got.data
  return { monety, zgłoszenia, wiadomości }
}
