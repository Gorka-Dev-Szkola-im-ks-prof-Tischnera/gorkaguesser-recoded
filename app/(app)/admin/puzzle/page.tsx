import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { EditorPage } from '@/features/admin/EditorPage'
import { loadPuzzle } from '@/features/admin/load/puzzle'
import { Loaded } from '@/features/admin/Loaded'
import { Loading } from '@/features/admin/parts'
import { PuzzleDays } from './PuzzleDays'

export const metadata: Metadata = { title: 'Puzzle dnia: panel', robots: { index: false, follow: false } }

/** /admin/puzzle: which photo every day has, and cutting it by hand. Admins only (proxy.ts and EditorPage). */
export default function AdminPuzzlePage() {
  return (
    <EditorPage href="/admin/puzzle" actions={<Link href="/puzzle" className="b g s">Podgląd</Link>}>
      <Suspense fallback={<Loading />}>
        <Loaded what="puzzle" load={loadPuzzle}>{(data) => <PuzzleDays data={data} />}</Loaded>
      </Suspense>
    </EditorPage>
  )
}
