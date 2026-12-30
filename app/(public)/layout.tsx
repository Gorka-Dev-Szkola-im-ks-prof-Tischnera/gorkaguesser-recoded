import type { ReactNode } from 'react'

/**
 * Two kinds of pages live here: `(site)/`, the ones to read, and full screens of their own (the guest game, a ban, an address that has to
 * be confirmed). Those that need to know who is playing bring their own <AppShell>, so this must not add a second one around it.
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return children
}
