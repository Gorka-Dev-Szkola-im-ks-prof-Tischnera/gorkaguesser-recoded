import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import EarnPageClient from '@/components/ads/EarnPageClient'

export default async function EarnPage() {
  const session = await auth()
  if (!session) redirect('/login')
  return <EarnPageClient />
}
