import { AppShell } from '@/components/redesign/app/AppShell'
import { loadShell } from '@/lib/shell'

/**
 * Every screen of the game. Guests get here too: /home, the shop, the ranking and a room by its code are open to them (proxy.ts), and the
 * rest of what they see tells them why it needs an account.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell data={await loadShell()}>{children}</AppShell>
}
