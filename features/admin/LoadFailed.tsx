'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { Failed, Loading } from './parts'

/** The data of a tab did not come. */
export function LoadFailed() {
  const router = useRouter()
  const [pending, start] = useTransition()
  return pending ? <Loading /> : <Failed text="Nie udało się wczytać danych." onRetry={() => start(() => router.refresh())} />
}
