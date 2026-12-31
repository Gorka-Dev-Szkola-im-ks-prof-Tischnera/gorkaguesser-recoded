import type { ReactNode } from 'react'
import { AppShell } from '@/components/redesign/app/AppShell'
import { sitePageMetadata } from '@/components/site/metadata'
import { ROUNDS_PER_GAME } from '@/lib/constants'
import { loadShell } from '@/lib/shell'

export const metadata = sitePageMetadata({
  title: 'Graj bez konta',
  description: `Pełna gra w GórkaGuessera bez rejestracji: ${ROUNDS_PER_GAME} rund, panoramy 360° ze szkoły i plan budynku do wbicia pinezki.`,
  path: '/guest-game',
})

/** `bare`: nothing turns up over a guest's game. The end of it asks who is playing: a signed-in player is not told to sign in. */
export default async function GuestGameLayout({ children }: { children: ReactNode }) {
  return <AppShell data={await loadShell()} bare>{children}</AppShell>
}
