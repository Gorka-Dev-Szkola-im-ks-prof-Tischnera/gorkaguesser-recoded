import type { ReactNode } from 'react'
import { AppShell } from '@/components/redesign/app/AppShell'
import { loadShell } from '@/lib/shell'

/** The account screens know who is signed in, and nothing turns up over them: no chests, no challenges, no way back to a room. */
export default async function AuthLayout({ children }: { children: ReactNode }) {
  return <AppShell bare data={await loadShell()}>{children}</AppShell>
}
