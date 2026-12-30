import type { Metadata } from 'next'
import Link from 'next/link'
import { EditorPage } from '@/features/admin/EditorPage'
import { AreaEditor } from './AreaEditor'

export const metadata: Metadata = { title: 'Plan szkoły: edytor', robots: { index: false, follow: false } }

/** /admin/lern-map: the rooms and places of Eksploruj, drawn and described on the plan. For admins and moderators (proxy.ts and EditorPage). */
export default function AreaEditorPage() {
  return (
    <EditorPage href="/admin/lern-map" wide actions={<Link href="/lern-map" className="b g s">Podgląd</Link>}>
      <AreaEditor />
    </EditorPage>
  )
}
