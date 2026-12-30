import type { Metadata } from 'next'
import { AdminPanel, type Query } from '@/features/admin/AdminPanel'

export const metadata: Metadata = { title: 'Panel admina', robots: { index: false, follow: false } }

/** /admin?tab=monety: the admin panel. Moderators are sent to /moderate, everybody else is turned away (proxy.ts and AdminPanel). */
export default async function AdminPage({ searchParams }: { searchParams: Promise<Query> }) {
  return <AdminPanel base="/admin" query={await searchParams} />
}
