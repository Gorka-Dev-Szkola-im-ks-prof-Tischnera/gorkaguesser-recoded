import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { EarnScreen } from '@/features/pass/EarnScreen'
import { auth } from '@/lib/auth'

export const metadata: Metadata = { title: 'Zarabiaj' }

export default async function EarnPage() {
  const session = await auth()
  if (!session) redirect('/')
  return <EarnScreen />
}
