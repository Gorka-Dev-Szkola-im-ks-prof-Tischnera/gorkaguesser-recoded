'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import {
  getVersusSocket,
  hasStoredSeat,
  leaveVersusRoom,
  useVersusSession,
} from '@/features/versus/versusSocket'

/* eslint-disable @next/next/no-img-element -- flat design art from /public at a
   fixed size; the optimiser adds a request per glyph for no benefit. */

const STATUS_LABEL: Record<string, string> = {
  lobby: 'Poczekalnia',
  playing: 'Gra trwa',
  results: 'Wyniki',
}

/**
 * "You are still in the room" — the little card that keeps a versus room alive
 * while you wander off to the shop.
 *
 * Before the socket was hoisted into `features/versus/versusSocket`, leaving
 * `/versus` tore the connection down and dropped you out of your lobby. Now the
 * connection outlives the page and this dock is the handle back to it.
 *
 * It renders nothing unless this tab actually holds a seat, and it never opens
 * a connection speculatively — a guest browsing the shop must not pay for a
 * socket that would draw nothing.
 */
export default function VersusDock() {
  const pathname = usePathname()
  const inRoom = useVersusSession((s) => s.inRoom)
  const roomCode = useVersusSession((s) => s.roomCode)
  const room = useVersusSession((s) => s.room)
  const connected = useVersusSession((s) => s.connected)

  // After a hard reload the seat is in sessionStorage but nothing is connected
  // yet. Only players who actually hold a seat open a socket here.
  useEffect(() => {
    if (inRoom || !hasStoredSeat()) return
    getVersusSocket()
  }, [inRoom])

  // On /versus the full room UI is already on screen; a floating copy of it
  // would just collide with the map drawer (which is also z-40).
  const onVersusRoute = pathname?.startsWith('/versus') ?? false
  if (onVersusRoute || !inRoom || !roomCode) return null

  const players = room?.players ?? []
  const status = room?.status ?? 'lobby'
  const capacity = room?.settings?.maxPlayers ?? players.length

  return (
    /* Positioned by the dock stack in AppDocks, not by itself — see the note
       there. `pointer-events-auto` is still required: the layer above is inert. */
    <div className="pointer-events-auto w-[min(320px,calc(100vw-1.5rem))]">
      <div className="relative -rotate-[0.6deg] rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),6px_7px_0_var(--gg-shadow)]">
        <span className="absolute -top-3 left-3 z-[1] inline-flex -rotate-2 items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
          <img src={ggArt('vs')} alt="" aria-hidden draggable={false} width={13} style={{ width: 13, height: 'auto' }} />
          Wciąż w pokoju
        </span>

        <div className="flex items-center gap-2.5 px-3.5 pb-2.5 pt-4">
          <span className="font-num text-[19px] leading-none tracking-[1px] text-[var(--gg-ink)]">
            {roomCode}
          </span>
          <span
            className={`inline-flex items-center gap-1 border-2 border-[var(--gg-edge)] px-1.5 py-[1px] font-mono text-[11px] font-bold uppercase tracking-[1px] ${
              status === 'playing'
                ? 'bg-[var(--gg-pink)] text-white'
                : 'bg-[var(--gg-lime)] text-[#141118]'
            }`}
          >
            {STATUS_LABEL[status] ?? status}
          </span>
          <span className="flex-1" />
          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[var(--gg-meta)]">
            <img src={ggIcon('emoji', 'smiley')} alt="" aria-hidden draggable={false} width={13} style={{ width: 13, height: 'auto' }} />
            {players.length}/{capacity}
          </span>
        </div>

        {/* Who is in there right now, so a lobby filling up is visible from
            wherever you happen to be. */}
        {players.length > 0 && (
          <div className="flex flex-wrap gap-1 px-3.5 pb-2">
            {players.slice(0, 6).map((p) => (
              <span
                key={p.username}
                title={p.displayName || p.username}
                className={`max-w-[92px] truncate border-2 border-[var(--gg-edge)] px-1.5 py-[1px] font-mono text-[11px] font-bold ${
                  p.disconnected
                    ? 'bg-[var(--gg-track)] text-[var(--gg-meta)] line-through'
                    : 'bg-[var(--gg-paper)] text-[var(--gg-ink)]'
                }`}
              >
                {p.displayName || p.username}
              </span>
            ))}
          </div>
        )}

        {!connected && (
          <p className="m-0 px-3.5 pb-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-pink)]">
            {/* The dock only renders while we hold a seat, so being
                disconnected always means we are trying to get back into it. */}
            Wracam do pokoju…
          </p>
        )}

        <div className="flex gap-2 border-t-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] p-2.5">
          <Link
            href="/versus"
            className="flex-1 cursor-pointer rounded-[3px] border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-2 py-1.5 text-center font-display text-[13px] uppercase tracking-[1px] text-white no-underline shadow-[2px_3px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5"
            style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
          >
            Wróć
          </Link>
          <button
            type="button"
            onClick={leaveVersusRoom}
            className="cursor-pointer border-2 border-dashed border-[var(--gg-sketch)] px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Wyjdź
          </button>
        </div>
      </div>
    </div>
  )
}
