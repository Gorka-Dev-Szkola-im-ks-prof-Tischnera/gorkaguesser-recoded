import { sitePageMetadata } from '@/components/site/metadata'
import { AppShell } from '@/components/redesign/app/AppShell'
import { loadShell } from '@/lib/shell'

/**
 * The walk round the school. Public, so it is outside `(app)`: proxy.ts lets anybody in.
 * Metadata goes through sitePageMetadata so the canonical and the whole OpenGraph card come together: a hand-written partial `openGraph`
 * would replace the root one and lose its picture.
 */
export const metadata = sitePageMetadata({
  title: 'Plan szkoły',
  description:
    'Nie znasz jeszcze Górki? Zobacz, gdzie są sale, sekretariat, biblioteka i szatnie, i przejdź wirtualną wycieczkę po szkole.',
  path: '/lern-map',
})

export default async function LernMapLayout({ children }: { children: React.ReactNode }) {
  return <AppShell data={await loadShell()}>{children}</AppShell>
}
