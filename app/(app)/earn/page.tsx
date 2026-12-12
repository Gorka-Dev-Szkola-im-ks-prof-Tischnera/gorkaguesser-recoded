import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import EarnPageClient from '@/components/ads/EarnPageClient'
import { currentSeasonSafe } from '@/lib/season'

export default async function EarnPage() {
  const session = await auth()
  if (!session) redirect('/')
  const season = await currentSeasonSafe()
  return <EarnPageClient seasonLabel={season?.label ?? null} />
}
