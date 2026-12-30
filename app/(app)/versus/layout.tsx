import type { Metadata } from 'next'
import type { ReactNode } from 'react'

/** The title lives here because page.tsx is a client component. An invitation, [code]/page.tsx, writes its own. */
export const metadata: Metadata = { title: 'Versus' }

export default function VersusLayout({ children }: { children: ReactNode }) {
  return children
}
