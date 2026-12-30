import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { loadPass } from '@/features/pass/loadPass'
import { PassScreen } from '@/features/pass/PassScreen'
import { auth } from '@/lib/auth'

export const metadata: Metadata = { title: 'Karnet' }

/** The battle pass and the quests. `?tab=zadania` opens the quests first, where a phone shows one of the two at a time. */
export default async function LevelRewardsPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const session = await auth()
  if (!session) redirect('/')
  const { tab } = await searchParams
  return <PassScreen data={await loadPass(parseInt(session.user.id))} view={tab === 'zadania' ? 'quests' : 'rewards'} />
}
