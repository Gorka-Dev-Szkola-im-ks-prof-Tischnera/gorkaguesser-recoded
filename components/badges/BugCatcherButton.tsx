'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { BadgeArt } from './BadgeArt'

type State = { applicable: boolean; granted: boolean } | null

/**
 * "Potwierdź błąd: daj Łowcę bugów" for a contact thread, admins only.
 * Grants the thread author the bug-catcher badge once (POST
 * /api/contact/threads/[id]/bug) and turns into a "Łowca bugów przyznany"
 * stamp. Renders nothing for non-admins and for guest threads.
 */
export function BugCatcherButton({ threadId, className }: { threadId: number; className?: string }) {
  const { data: session } = useSession()
  const isAdmin = !!session?.user?.isAdmin
  const [state, setState] = useState<State>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!isAdmin) return
    let alive = true
    fetch(`/api/contact/threads/${threadId}/bug`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (alive && j) setState({ applicable: !!j.applicable, granted: !!j.granted }) })
      .catch(() => null)
    return () => { alive = false }
  }, [threadId, isAdmin])

  if (!isAdmin || !state?.applicable) return null

  if (state.granted) {
    return (
      <span className={`inline-flex min-h-11 items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)] ${className ?? ''}`}>
        <BadgeArt id="bug_catcher" size={20} />
        Łowca bugów przyznany
      </span>
    )
  }

  async function confirmBug() {
    setBusy(true)
    try {
      const res = await fetch(`/api/contact/threads/${threadId}/bug`, { method: 'POST' })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(typeof j.error === 'string' ? j.error : 'Nie udało się'); return }
      setState({ applicable: true, granted: true })
      toast.success(j.already ? 'Ten gracz już ma Łowcę bugów' : 'Przyznano Łowcę bugów')
    } catch {
      toast.error('Błąd połączenia')
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      onClick={confirmBug}
      disabled={busy}
      className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-px disabled:cursor-wait disabled:opacity-60 ${className ?? ''}`}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BadgeArt id="bug_catcher" size={20} />}
      Potwierdź błąd: daj Łowcę bugów
    </button>
  )
}
