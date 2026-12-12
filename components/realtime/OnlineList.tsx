'use client'

import Link from 'next/link'
import { useState } from 'react'
import { PlayerChip } from '@/components/player'
import { cn } from '@/lib/utils'
import { PRESENCE_LABELS, type OnlineListEntry, type PresenceStatus } from '@/lib/socket/realtimeContract'
import { sendChallenge, sendInvite } from './actions'
import { useRealtimeStore } from './realtimeStore'
import { useOnlineList } from './usePresence'

/**
 * Who is online, for the viewer: online friends first (each with "online",
 * "w lobby" or "w grze"), then players from recent matches (when asked), then
 * everyone else who shows it, and the total.
 *
 * Every row is a PlayerChip (frame, nickname style, tag) with the online dot,
 * and its actions:
 *   Wyzwij   a duel challenge, when their "Kto może mnie zapraszać" allows it
 *   Zaproś   when the viewer sits in a lobby with a free seat
 *   Dołącz   a friend's public lobby
 *
 * Used by the "Online" sheet (OnlineSheet, opened from the HUD), the lobby's invite sheet
 * (`variant="invite"`: only rows that can be invited, recent players too),
 * and exported for the friends page.
 */
export interface OnlineListProps {
  /** Refetch while true (a sheet that is open, a page that shows it). Default true. */
  active?: boolean
  /** 'all' (default): every section. 'invite': players who can be invited into the viewer's lobby. */
  variant?: 'all' | 'invite'
  /** Add players from the viewer's recent matches. Default: true for 'invite'. */
  recent?: boolean
  /** Called when a row navigates away (Dołącz, a profile link), e.g. to close a sheet. */
  onNavigate?: () => void
  className?: string
}

const STATUS_CHIP: Record<PresenceStatus, string> = {
  online: 'bg-[var(--gg-lime)] text-[#141118]',
  lobby: 'bg-[var(--gg-cyan)] text-[#141118]',
  game: 'bg-[var(--gg-pink)] text-white',
}

function StatusChip({ status }: { status: PresenceStatus }) {
  return (
    <span className={cn('inline-block border-2 border-[var(--gg-edge)] px-1.5 py-px font-mono text-[11px] font-bold uppercase leading-tight tracking-[1px]', STATUS_CHIP[status])}>
      {PRESENCE_LABELS[status]}
    </span>
  )
}

const ACTION = 'gg-press inline-flex min-h-11 flex-none cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] px-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] disabled:cursor-default disabled:opacity-60'

function Row({
  row,
  myRoom,
  sent,
  markSent,
  allowChallenge,
}: {
  row: OnlineListEntry
  myRoom: string | null
  sent: boolean
  markSent: (id: number) => void
  /** Off in the invite sheet: an accepted duel would pull the viewer out of their lobby. */
  allowChallenge: boolean
}) {
  const waiting = useRealtimeStore((s) => s.outgoing.some((c) => c.to.id === row.player.id))
  const [busy, setBusy] = useState<'challenge' | 'invite' | null>(null)
  const id = row.player.id

  const challenge = async () => {
    setBusy('challenge')
    await sendChallenge(id)
    setBusy(null)
  }
  const invite = async () => {
    if (!myRoom) return
    setBusy('invite')
    const res = await sendInvite(id, myRoom)
    setBusy(null)
    if (res?.ok) markSent(id)
  }

  return (
    <li className="flex items-center gap-2 border-b-2 border-dashed border-[var(--gg-rule)] px-4 py-2 last:border-b-0">
      <PlayerChip
        player={row.player}
        size="sm"
        level={row.player.level}
        online
        meta={<StatusChip status={row.status} />}
        href={`/profile/${encodeURIComponent(row.player.username)}`}
        className="min-w-0 flex-1"
      />
      {row.friend && row.room && row.status === 'lobby' && !myRoom && (
        <Link
          href={`/versus?join=${encodeURIComponent(row.room)}`}
          className={cn(ACTION, 'bg-[var(--gg-cyan)] text-[#141118]')}
        >
          Dołącz
        </Link>
      )}
      {myRoom && row.canInvite && (
        <button type="button" disabled={busy !== null || sent} onClick={() => void invite()} className={cn(ACTION, 'bg-[var(--gg-lime)] text-[#141118]')}>
          {sent ? 'Wysłano' : busy === 'invite' ? 'Wysyłam' : 'Zaproś'}
        </button>
      )}
      {allowChallenge && row.canChallenge && row.status !== 'game' && (
        <button type="button" disabled={busy !== null || waiting} onClick={() => void challenge()} className={cn(ACTION, 'bg-[var(--gg-yellow)] text-[#141118]')}>
          {waiting ? 'Czekam' : busy === 'challenge' ? 'Wysyłam' : 'Wyzwij'}
        </button>
      )}
    </li>
  )
}

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section className="pb-1">
      <h3 className="m-0 flex items-center gap-2 px-4 pb-1 pt-3 font-mono text-[11px] font-bold uppercase tracking-[1.5px] text-[var(--gg-meta)]">
        {title}
        <span className="font-num text-[13px] text-[var(--gg-ink)]">{count}</span>
      </h3>
      <ul className="m-0 list-none p-0">{children}</ul>
    </section>
  )
}

export function OnlineList({ active = true, variant = 'all', recent, onNavigate, className }: OnlineListProps) {
  const inviteOnly = variant === 'invite'
  const { data, loading, failed, refresh } = useOnlineList(active, { recent: recent ?? inviteOnly })
  const [sent, setSent] = useState<ReadonlySet<number>>(new Set())
  const markSent = (id: number) => setSent((prev) => new Set(prev).add(id))

  if (!data) {
    return (
      <div className={cn('px-4 py-6 text-center font-ui text-[14px] text-[var(--gg-muted)]', className)}>
        {loading || !failed ? 'Sprawdzam, kto jest online…' : (
          <>
            <p className="m-0 mb-2">Nie udało się pobrać listy. Sprawdź połączenie.</p>
            <button type="button" onClick={refresh} className={cn(ACTION, 'bg-[var(--gg-paper)] text-[var(--gg-ink)]')}>
              Spróbuj jeszcze raz
            </button>
          </>
        )}
      </div>
    )
  }

  const pick = (rows: OnlineListEntry[]) => (inviteOnly ? rows.filter((r) => r.canInvite) : rows)
  const friends = pick(data.friends)
  const recentRows = pick(data.recent)
  const others = pick(data.others)
  const rowProps = { myRoom: data.myRoom, markSent, allowChallenge: !inviteOnly }

  if (inviteOnly && !data.myRoom) {
    return (
      <p className={cn('m-0 px-4 py-6 text-center font-ui text-[14px] text-[var(--gg-muted)]', className)}>
        Zaproszenia wyślesz z lobby, w którym jest wolne miejsce.
      </p>
    )
  }

  const empty = friends.length + recentRows.length + others.length === 0

  return (
    // Any link in a row (a profile, "Dołącz") leaves the page: let the sheet close.
    <div className={className} onClickCapture={(e) => { if ((e.target as HTMLElement).closest('a[href]')) onNavigate?.() }}>
      {!inviteOnly && (
        <p className="m-0 flex items-center gap-2 px-4 pt-3 font-ui text-[14px] font-bold text-[var(--gg-ink)]">
          <span aria-hidden className="inline-block h-2.5 w-2.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)]" />
          Online teraz: <span className="font-num text-[16px]">{data.count}</span>
        </p>
      )}
      {friends.length > 0 && (
        <Section title="Znajomi" count={friends.length}>
          {friends.map((r) => <Row key={r.player.id} row={r} sent={sent.has(r.player.id)} {...rowProps} />)}
        </Section>
      )}
      {recentRows.length > 0 && (
        <Section title="Ostatnio grali z tobą" count={recentRows.length}>
          {recentRows.map((r) => <Row key={r.player.id} row={r} sent={sent.has(r.player.id)} {...rowProps} />)}
        </Section>
      )}
      {others.length > 0 && (
        <Section title={inviteOnly ? 'Inni gracze' : 'Inni gracze online'} count={others.length}>
          {others.map((r) => <Row key={r.player.id} row={r} sent={sent.has(r.player.id)} {...rowProps} />)}
        </Section>
      )}
      {empty && (
        <p className="m-0 px-4 py-6 text-center font-ui text-[14px] text-[var(--gg-muted)]">
          {inviteOnly
            ? 'Nikt z twoich znajomych ani ostatnich rywali nie może teraz dołączyć. Skopiuj link i wyślij go sam.'
            : 'Na razie nikogo tu nie ma. Zajrzyj za chwilę albo zaproś znajomych.'}
        </p>
      )}
    </div>
  )
}

export default OnlineList
