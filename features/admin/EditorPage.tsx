import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { loadShell } from '@/lib/shell'
import { AdminFrame } from './AdminFrame'
import { EDITORS, type EditorHref } from './tabs'

/** A page of its own in the frame of the panel: the map editors and the daily puzzle. Moderators get only those marked `staff`, as proxy.ts says too. */
export async function EditorPage({ href, actions, wide, children }: { href: EditorHref; /** links next to the title */ actions?: ReactNode; /** it fills the window with a map */ wide?: boolean; children: ReactNode }) {
  const { player } = await loadShell()
  const editor = EDITORS.find((x) => x.href === href)
  if (!editor || !(player?.isAdmin || (editor.staff && player?.isModerator))) notFound()
  return <AdminFrame base={player.isAdmin ? '/admin' : '/moderate'} isAdmin={player.isAdmin} open={href} title={editor.name} note={editor.note} actions={actions} wide={wide}>{children}</AdminFrame>
}
