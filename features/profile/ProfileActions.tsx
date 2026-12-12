'use client'

import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { GGIcon } from '@/components/gg'
import { sendChallenge, sendInvite } from '@/components/realtime'
import { useVersusSession } from '@/features/versus/versusSocket'
import type { ProfileRelation } from '@/lib/profileSocialTypes'
import type { VisibleStatus } from '@/lib/socket/realtimeContract'
import { FRIEND_ACTION_DONE, friendAction, sendFriendRequest, type FriendAction } from './friendApi'

/* The design's hard-edged buttons, 44 px tall. */
const BTN =
  'gg-press inline-flex min-h-11 flex-none cursor-pointer items-center justify-center gap-2 border-[3px] border-[var(--gg-edge)] px-3.5 font-display text-[13px] uppercase tracking-[1px] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)] disabled:cursor-default disabled:opacity-60'
const MICRO =
  'gg-press inline-flex min-h-11 flex-none cursor-pointer items-center justify-center gap-1.5 border-[3px] border-[var(--gg-edge)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] disabled:cursor-default disabled:opacity-60'
const GHOST =
  'gg-press inline-flex min-h-11 flex-none cursor-pointer items-center justify-center gap-1.5 border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)] disabled:cursor-default disabled:opacity-60'

/**
 * The buttons on another player's profile: the friend state (Dodaj
 * znajomego, Akceptuj, Wycofaj, Znajomy), Wyzwij (a duel challenge through
 * the realtime layer, which enforces their invite policy, bans and blocks),
 * Zaproś do pokoju when the viewer sits in a lobby, Dołącz when a friend is
 * in a public one, and behind "•••" Usuń ze znajomych, Zablokuj or
 * Odblokuj, and Zgłoś. A block hides the challenge and invite buttons; the
 * server refuses them anyway.
 */
export function ProfileActions({
  userId,
  name,
  initialRelation,
  status,
  room,
  onReport,
  onRelationChange,
}: {
  userId: number
  name: string
  initialRelation: ProfileRelation
  status: VisibleStatus
  /** Their lobby code (friends only). */
  room: string | null
  onReport: () => void
  onRelationChange?: (relation: ProfileRelation) => void
}) {
  const [relation, setRelationState] = useState<ProfileRelation>(initialRelation)
  const [busy, setBusy] = useState<string | null>(null)
  const [more, setMore] = useState(false)
  const [confirm, setConfirm] = useState<'remove' | 'block' | null>(null)
  const myRoom = useVersusSession((s) => (s.inRoom ? s.roomCode : null))

  const setRelation = (r: ProfileRelation) => {
    setRelationState(r)
    onRelationChange?.(r)
  }

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key)
    try { await fn() } finally { setBusy(null) }
  }

  const add = () =>
    run('add', async () => {
      const res = await sendFriendRequest(userId)
      if (!res.ok) { toast.error(res.error); return }
      setRelation(res.accepted ? 'friends' : 'pending_sent')
      toast.success(res.accepted ? 'Jesteście znajomymi!' : 'Zaproszenie wysłane!')
    })

  const act = (action: FriendAction, next: ProfileRelation) =>
    run(action, async () => {
      const res = await friendAction(userId, action)
      if (!res.ok) { toast.error(res.error); return }
      toast.success(FRIEND_ACTION_DONE[action])
      setRelation(next)
      setConfirm(null)
      setMore(false)
    })

  const blocked = relation === 'blocked'
  const disabled = busy !== null

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2.5">
        {relation === 'none' && (
          <button type="button" className={cn(BTN, '-rotate-1 bg-[var(--gg-yellow)] text-[#141118]')} disabled={disabled} onClick={add}>
            <GGIcon group="emoji" name="fist-bump" size={18} />
            Dodaj znajomego
          </button>
        )}
        {relation === 'pending_sent' && (
          <>
            <span className="inline-flex min-h-11 items-center gap-2 border-[3px] border-dashed border-[var(--gg-sketch)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
              <GGIcon group="fun" name="hourglass" size={16} />
              Zaproszenie wysłane
            </span>
            <button type="button" className={GHOST} disabled={disabled} onClick={() => act('cancel', 'none')}>Wycofaj</button>
          </>
        )}
        {relation === 'pending_received' && (
          <>
            <button type="button" className={cn(BTN, '-rotate-1 bg-[var(--gg-lime)] text-[#141118]')} disabled={disabled} onClick={() => act('accept', 'friends')}>
              <GGIcon group="fun" name="checkmark" size={18} />
              Akceptuj
            </button>
            <button type="button" className={GHOST} disabled={disabled} onClick={() => act('reject', 'none')}>Odrzuć</button>
          </>
        )}
        {relation === 'friends' && (
          <span className="inline-flex min-h-11 rotate-1 items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]">
            <GGIcon group="fun" name="checkmark" size={16} />
            Znajomy
          </span>
        )}
        {blocked && (
          <span className="inline-flex min-h-11 -rotate-1 items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-ink)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-card)]">
            <GGIcon group="object" name="lock" size={16} />
            Zablokowany
          </span>
        )}

        {!blocked && status !== 'game' && (
          <button type="button" className={cn(BTN, 'rotate-[0.6deg] bg-[var(--gg-pink)] text-white')} disabled={disabled} onClick={() => run('duel', () => sendChallenge(userId))}>
            <GGIcon group="fun" name="target" size={18} />
            Wyzwij
          </button>
        )}
        {!blocked && myRoom && room !== myRoom && (
          <button type="button" className={cn(MICRO, 'bg-[var(--gg-cyan)] text-[#141118]')} disabled={disabled} onClick={() => run('invite', () => sendInvite(userId, myRoom))}>
            <GGIcon group="fun" name="balloon" size={16} />
            Zaproś do pokoju
          </button>
        )}
        {!blocked && !myRoom && status === 'lobby' && room && (
          <Link href={`/versus?join=${encodeURIComponent(room)}`} className={cn(MICRO, 'bg-[var(--gg-lime)] text-[#141118] no-underline')}>
            Dołącz do lobby
          </Link>
        )}

        <button
          type="button"
          className={cn(GHOST, 'ml-auto min-w-11 px-2')}
          aria-expanded={more}
          aria-label={more ? 'Mniej opcji' : `Więcej opcji: ${name}`}
          onClick={() => { setMore((m) => !m); setConfirm(null) }}
        >
          <span aria-hidden className="text-base leading-none">{more ? '×' : '•••'}</span>
        </button>
      </div>

      {more && !confirm && (
        <div className="flex flex-wrap gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-2.5">
          {relation === 'friends' && (
            <button type="button" className={GHOST} disabled={disabled} onClick={() => setConfirm('remove')}>Usuń ze znajomych</button>
          )}
          {blocked ? (
            <button type="button" className={cn(MICRO, 'bg-[var(--gg-card)] text-[var(--gg-ink)]')} disabled={disabled} onClick={() => act('unblock', 'none')}>Odblokuj</button>
          ) : (
            <button type="button" className={GHOST} disabled={disabled} onClick={() => setConfirm('block')}>Zablokuj</button>
          )}
          <button type="button" className={GHOST} onClick={() => { setMore(false); onReport() }}>
            <GGIcon group="fun" name="flag" size={14} />
            Zgłoś
          </button>
        </div>
      )}
      {confirm && (
        <div className="flex flex-wrap items-center gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-2.5">
          <span className="font-hand text-[19px] leading-tight text-[var(--gg-muted)]">
            {confirm === 'remove'
              ? `Usunąć ${name} ze znajomych?`
              : 'Zablokować? Znikniecie sobie z list, bez wyzwań i zaproszeń.'}
          </span>
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              className={cn(MICRO, 'bg-[var(--gg-pink)] text-white')}
              disabled={disabled}
              onClick={() => (confirm === 'remove' ? act('remove', 'none') : act('block', 'blocked'))}
            >
              {confirm === 'remove' ? 'Usuń' : 'Zablokuj'}
            </button>
            <button type="button" className={GHOST} disabled={disabled} onClick={() => setConfirm(null)}>Nie</button>
          </div>
        </div>
      )}
    </div>
  )
}
