import type { Metadata } from 'next'
import Link from 'next/link'
import { EditorPage } from '@/features/admin/EditorPage'
import ConnectionsTool from './ConnectionsTool'

export const metadata: Metadata = { title: 'Połączenia panoram', robots: { index: false, follow: false } }

/**
 * /admin/lern-map/polaczenia: the walk graph of Eksploruj. A sibling of the area editor rather than a mode inside it, so it can be linked to
 * directly. For admins and moderators (proxy.ts and EditorPage), and so is the API it calls.
 */
export default function PanoramaLinksPage() {
  return (
    <EditorPage href="/admin/lern-map/polaczenia" wide actions={<Link href="/lern-map" className="b g s">Podgląd</Link>}>
      <ConnectionsTool />
    </EditorPage>
  )
}
