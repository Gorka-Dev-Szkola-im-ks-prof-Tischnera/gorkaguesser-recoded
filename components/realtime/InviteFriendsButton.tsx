'use client'

import { useCallback, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import ShellSheet from '@/components/shell/ShellSheet'
import { cn } from '@/lib/utils'
import { OnlineList } from './OnlineList'
import { useRealtimeStore } from './realtimeStore'

const noop = () => () => {}

/**
 * "Zaproś znajomych" in a versus lobby: opens a sheet of online friends and
 * recent rivals who may be invited, each with "Zaproś". The invite itself is
 * checked on the server (the sender must sit in this lobby, the room must
 * have a free seat, the target's "Kto może mnie zapraszać"), and "Dołącz" on
 * the other side goes through the normal /versus?join=CODE flow.
 *
 * The sheet is portalled to <body>: the lobby screen has tilted cards and the
 * sheet is `position: fixed`, so it must not live under any of them.
 *
 * Renders nothing for a signed-out tab (no RealtimeProvider), so the lobby
 * keeps only its "copy link" button there.
 */
export function InviteFriendsButton({ roomCode, className }: { roomCode: string; className?: string }) {
  const enabled = useRealtimeStore((s) => s.enabled)
  const mounted = useSyncExternalStore(noop, () => true, () => false)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])

  if (!enabled || !roomCode) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={cn(
          'inline-flex min-h-11 cursor-pointer items-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-3.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5',
          className,
        )}
      >
        Zaproś znajomych
      </button>
      {mounted && createPortal(
        <ShellSheet open={open} onClose={close} title="Zaproś do pokoju" accent="var(--gg-lime)">
          <p className="m-0 px-4 pt-3 font-ui text-[13px] leading-snug text-[var(--gg-muted)]">
            Widzisz tu tych, którzy są online i mogą dostać zaproszenie. Przyjdzie im dymek z przyciskiem „Dołącz”.
          </p>
          <OnlineList active={open} variant="invite" onNavigate={close} className="pb-[calc(1rem+env(safe-area-inset-bottom))]" />
        </ShellSheet>,
        document.body,
      )}
    </>
  )
}

export default InviteFriendsButton
