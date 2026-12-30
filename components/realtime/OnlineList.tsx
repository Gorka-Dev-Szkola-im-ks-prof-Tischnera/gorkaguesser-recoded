'use client'

import { useState, type ReactNode } from 'react'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { nick, Person } from '@/features/people/Person'
import { level, NOW } from '@/features/people/words'
import type { OnlineListEntry } from '@/lib/socket/realtimeContract'
import { sendChallenge, sendInvite } from './actions'
import { useRealtimeStore } from './realtimeStore'
import { useOnlineList } from './usePresence'

/**
 * Who is online, for the viewer: friends first, then players from recent matches (when asked), then everyone else who shows it. Every row
 * has its face, nick and title as they wear them, what they do right now, and:
 *   Wyzwij   a duel challenge, when their "Kto może mnie zapraszać" allows it
 *   Zaproś   when the viewer sits in a lobby with a free seat
 *   Dołącz   a friend's room
 *
 * It has no paper of its own: put it into a Sheet.
 */
export interface OnlineListProps {
  /** Refetch while true (a sheet that is open, a page that shows it). Default true. */
  active?: boolean
  /** 'all' (default): every section. 'invite': players who can be invited into the viewer's lobby. */
  variant?: 'all' | 'invite'
  /** Add players from the viewer's recent matches. Default: true for 'invite'. */
  recent?: boolean
  /** Called when a row leads away (Dołącz, a profile), e.g. to close a sheet. */
  onNavigate?: () => void
  className?: string
}

function Row({ row, myRoom, duels }: { row: OnlineListEntry; myRoom: string | null; /** off in the invite sheet: an accepted duel would pull the viewer out of their lobby */ duels: boolean }) {
  const { player: p, status, room } = row
  const waiting = useRealtimeStore((s) => s.outgoing.some((c) => c.to.id === p.id))
  const sent = useRealtimeStore((s) => myRoom !== null && s.sentInvites.get(p.id)?.room === myRoom)
  const [busy, setBusy] = useState(false)
  const run = async (deed: () => Promise<unknown>) => {
    if (busy) return
    setBusy(true)
    await deed()
    setBusy(false)
  }
  return (
    <Person who={p} status={status} line={`${NOW[status]} · ${level(p)}`}>
      {row.friend && room && status === 'lobby' && !myRoom && <BtnLink tone="l" small aria-label={`Dołącz do pokoju: ${nick(p)}`} href={`/versus?join=${encodeURIComponent(room)}`}>Dołącz</BtnLink>}
      {myRoom && row.canInvite && (sent ? <span className="sent">Zaproszono</span> : <Btn tone="l" small data-sfx="none" aria-disabled={busy} aria-label={`Zaproś do pokoju: ${nick(p)}`} onClick={() => void run(() => sendInvite(p.id, myRoom))}>Zaproś</Btn>)}
      {duels && row.canChallenge && status !== 'game' && (waiting ? <span className="sent">Czekam…</span> : <Btn tone="y" small data-sfx="none" aria-disabled={busy} aria-label={`Wyzwij: ${nick(p)}`} onClick={() => void run(() => sendChallenge(p.id))}>Wyzwij</Btn>)}
    </Person>
  )
}

const Group = ({ name, count, children }: { name: string; count: number; children: ReactNode }) => (
  <section aria-label={name}>
    <h3 className="optk">{name} <em>{count}</em></h3>
    <ul className="wp9-lil">{children}</ul>
  </section>
)

export function OnlineList({ active = true, variant = 'all', recent, onNavigate, className = '' }: OnlineListProps) {
  const inviting = variant === 'invite'
  const { data, loading, failed, refresh } = useOnlineList(active, { recent: recent ?? inviting })

  if (!data)
    return loading || !failed
      ? <p className={className} role="status">Sprawdzam, kto jest online…</p>
      : <div className={className}><p role="alert">Nie udało się pobrać listy. Sprawdź połączenie.</p><Btn tone="y" small onClick={refresh}>Spróbuj ponownie</Btn></div>
  if (inviting && !data.myRoom) return <p className={className}>Zaproszenia wyślesz z lobby, w którym jest wolne miejsce.</p>

  const group = (name: string, all: OnlineListEntry[]) => {
    const rows = inviting ? all.filter((r) => r.canInvite) : all
    return rows.length > 0 && (
      <Group key={name} name={name} count={rows.length}>
        {rows.map((r) => <Row key={r.player.id} row={r} myRoom={data.myRoom} duels={!inviting} />)}
      </Group>
    )
  }
  const groups = [group('Znajomi', data.friends), group('Ostatnio grali z Tobą', data.recent), group(inviting ? 'Inni gracze' : 'Inni online', data.others)].filter(Boolean)
  return (
    // every link in a row leaves the page, so the sheet around it can close
    <div className={className} onClickCapture={(e) => e.target instanceof Element && e.target.closest('a[href]') && onNavigate?.()}>
      {groups.length ? groups : <p>{inviting ? 'Nikt ze znajomych ani ostatnich rywali nie może teraz dołączyć. Skopiuj link i wyślij go komuś.' : 'Na razie nikogo tu nie ma. Zajrzyj za chwilę albo zaproś znajomych.'}</p>}
    </div>
  )
}
