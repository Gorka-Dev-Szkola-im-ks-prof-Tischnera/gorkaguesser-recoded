'use client'

import { Pill } from '@/features/admin/parts'
import { send } from '@/features/admin/send'
import { useDo } from '@/features/admin/useDo'
import { useGet } from '@/features/admin/useGet'

/** Admins only: the badge for whoever reported a bug that turned out real. The server gives it once, however often one asks. */
export function BugCatcher({ threadId, who }: { threadId: number; who: string }) {
  const url = `/api/contact/threads/${threadId}/bug`
  const { data, put } = useGet<{ applicable: boolean; granted: boolean }>(url)
  const { busy, note, run } = useDo<'grant'>()
  if (!data?.applicable) return null
  if (data.granted) return <Pill tone="ok">Łowca bugów przyznany</Pill>
  const grant = async () => {
    if (await run('grant', () => send(url, 'POST'))) put({ applicable: true, granted: true })
  }
  return (
    <>
      <button type="button" className="b g s" disabled={busy !== null} onClick={grant} title={`${who} dostanie odznakę i powiadomienie`}>To był błąd: daj Łowcę bugów</button>
      {note?.bad && <span role="alert" className="wp13-quiet">{note.text}</span>}
    </>
  )
}
