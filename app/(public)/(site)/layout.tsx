import { AppShell } from '@/components/redesign/app/AppShell'
import { loadShell } from '@/lib/shell'

/** The pages to read. They look like the rest of the game, with the same island and dock, so they need to know who is reading. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  return <AppShell data={await loadShell()}>{children}</AppShell>
}
