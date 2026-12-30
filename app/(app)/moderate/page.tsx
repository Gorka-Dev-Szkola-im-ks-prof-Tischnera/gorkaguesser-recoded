import type { Metadata } from 'next'
import { AdminPanel, type Query } from '@/features/admin/AdminPanel'

export const metadata: Metadata = { title: 'Panel moderatora', robots: { index: false, follow: false } }

/** /moderate?tab=wiadomości&thread=12: the same panel with only what a moderator may do. */
export default async function ModeratePage({ searchParams }: { searchParams: Promise<Query> }) {
  return <AdminPanel base="/moderate" query={await searchParams} />
}
