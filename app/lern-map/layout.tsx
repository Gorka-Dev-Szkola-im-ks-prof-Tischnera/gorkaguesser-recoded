import { sitePageMetadata } from '@/components/site/metadata'
import SessionProvider from '@/components/SessionProvider'

/**
 * `/lern-map` sits outside the `(app)` route group on purpose: it is public,
 * and it must not pull in the app chrome, the navbar's queries or `AppDocks`.
 *
 * But that also means it is outside the `SessionProvider` mounted in
 * `app/(app)/layout.tsx`, and the page calls `useSession()` to decide whether to
 * offer an admin the link to the editor. Without a provider that throws during
 * prerender and fails the build, so the provider is mounted here, scoped to
 * this route only.
 *
 * No `session` prop is passed: it resolves client-side, which keeps the page
 * statically prerenderable for crawlers. A logged-out visitor simply never sees
 * the admin link.
 *
 * Metadata goes through sitePageMetadata so the canonical and the full
 * OpenGraph card come together: a hand-written partial `openGraph` here used
 * to replace the root one wholesale and drop its image.
 */
export const metadata = sitePageMetadata({
  title: 'Plan szkoły',
  description:
    'Nie znasz jeszcze Górki? Zobacz, gdzie są sale, sekretariat, biblioteka i szatnie, i przejdź wirtualną wycieczkę po szkole.',
  path: '/lern-map',
})

export default function LernMapLayout({ children }: { children: React.ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>
}
