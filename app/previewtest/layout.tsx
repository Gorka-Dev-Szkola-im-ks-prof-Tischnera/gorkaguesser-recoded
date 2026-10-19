import type { Metadata } from 'next'
import ConceptChrome from './ConceptChrome'

/*
 * /previewtest: clickable mockups of the "connected systems" redesign.
 * Static placeholder data only. Nothing here reads the database, so it is
 * safe to show around and safe to delete in one go once the ideas land.
 */
export const metadata: Metadata = {
  title: 'Koncept redesignu',
  robots: { index: false, follow: false },
}

export default function PreviewTestLayout({ children }: { children: React.ReactNode }) {
  return <ConceptChrome>{children}</ConceptChrome>
}
