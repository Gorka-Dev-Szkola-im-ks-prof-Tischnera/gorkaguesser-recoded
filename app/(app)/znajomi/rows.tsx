'use client'

import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { PlayerChip } from '@/components/player'
import { GGIcon } from '@/components/gg'
import { sendChallenge, sendInvite } from '@/components/realtime'
import { PresenceTape } from '@/features/profile/PresenceTape'
import {
  FRIEND_ACTION_DONE,
  friendAction,
  lastSeenLabel,
  sendFriendRequest,
  type FriendAction,
} from '@/features/profile/friendApi'
import type { FriendCard, FriendEntry, RequestEntry, SearchEntry, SuggestionEntry } from '@/lib/friendsShape'
import type { VisibleStatus } from '@/lib/socket/realtimeContract'

/** A 44 px action: the design's hard-edged micro button. */
export const ACT =
  'gg-press inline-flex min-h-11 flex-none cursor-pointer items-center justify-center gap-1.5 border-[3px] border-[var(--gg-edge)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] disabled:cursor-default disabled:opacity-60'
export const ACT_LIME = cn(ACT, 'bg-[var(--gg-lime)] text-[#141118]')
export const ACT_PINK = cn(ACT, 'bg-[var(--gg-pink)] text-white')
export const ACT_CYAN = cn(ACT, 'bg-[var(--gg-cyan)] text-[#141118]')
export const ACT_YELLOW = cn(ACT, 'bg-[var(--gg-yellow)] text-[#141118]')
export const ACT_PAPER = cn(ACT, 'bg-[var(--gg-card)] text-[var(--gg-ink)]')
export const ACT_GHOST =
  'gg-press inline-flex min-h-11 flex-none cursor-pointer items-center justify-center gap-1.5 border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)] disabled:cursor-default disabled:opacity-60'

const CARD =
  'gg-fr-in relative border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-2.5 shadow-[0_0_0_2px_var(--gg-halo),4px_4px_0_var(--gg-shadow)]'

const nameOf = (p: FriendCard) => p.displayName || p.username

/** Run a friend action with its toast; resolves true when it went through. */
export async function runFriendAction(p: FriendCard, action: FriendAction): Promise<boolean> {
  const res = await friendAction(p.id, action)
  if (res.ok) toast.success(FRIEND_ACTION_DONE[action])
  else toast.error(res.error)
  return res.ok
}

function Card({ index, children, className }: { index: number; children: ReactNode; className?: string }) {
  return (
    <li className={cn(CARD, className)} style={{ ['--i' as string]: index }}>
      {children}
    </li>
  )
}

/** "Na pewno?" inline, so nothing pops over the list. */
function Confirm({
  question,
  yes,
  busy,
  onYes,
  onNo,
}: {
  question: string
  yes: string
  busy: boolean
  onYes: () => void
  onNo: () => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-2">
      <span className="font-hand text-[19px] leading-tight text-[var(--gg-muted)]">{question}</span>
      <div className="ml-auto flex gap-2">
        <button type="button" className={ACT_PINK} disabled={busy} onClick={onYes}>{yes}</button>
        <button type="button" className={ACT_GHOST} disabled={busy} onClick={onNo}>Nie</button>
      </div>
    </div>
  )
}

/* ── Znajomi ─────────────────────────────────────────────────────────────── */

export function FriendRow({
  friend,
  status,
  room,
  myRoom,
  index,
  onChanged,
}: {
  friend: FriendEntry
  status: VisibleStatus
  room: string | null
  /** The lobby the viewer sits in, if any: "Zaproś" appears. */
  myRoom: string | null
  index: number
  onChanged: () => void
}) {
  const [more, setMore] = useState(false)
  const [confirm, setConfirm] = useState<'remove' | 'block' | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const seen = status === 'offline' ? lastSeenLabel(friend.lastActiveAt) : null

  const act = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key)
    try { await fn() } finally { setBusy(null) }
  }
  const destroy = (action: 'remove' | 'block') =>
    act(action, async () => {
      if (await runFriendAction(friend, action)) onChanged()
      setConfirm(null)
    })

  return (
    <Card index={index}>
      <div className="flex items-start gap-2">
        <PlayerChip
          player={friend}
          size="md"
          level={friend.level}
          schoolClass={friend.schoolClass}
          badges={friend.badges}
          online={status !== 'offline'}
          meta={seen ? <span className="normal-case tracking-normal">aktywny {seen}</span> : undefined}
          className="min-w-0 flex-1"
        />
        <PresenceTape status={status} className="mt-1 -rotate-2" />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {status !== 'game' && (
          <button
            type="button"
            className={ACT_PINK}
            disabled={busy !== null}
            onClick={() => act('duel', () => sendChallenge(friend.id))}
          >
            <GGIcon group="emoji" name="fist-bump" size={16} />
            Wyzwij
          </button>
        )}
        {myRoom && room !== myRoom && (
          <button
            type="button"
            className={ACT_CYAN}
            disabled={busy !== null}
            onClick={() => act('invite', () => sendInvite(friend.id, myRoom))}
          >
            Zaproś do pokoju
          </button>
        )}
        {!myRoom && status === 'lobby' && room && (
          <Link href={`/versus?join=${encodeURIComponent(room)}`} className={cn(ACT_LIME, 'no-underline')}>
            Dołącz
          </Link>
        )}
        <button
          type="button"
          className={cn(ACT_GHOST, 'ml-auto min-w-11 px-2')}
          aria-expanded={more}
          aria-label={more ? 'Mniej opcji' : `Więcej opcji: ${nameOf(friend)}`}
          onClick={() => { setMore((m) => !m); setConfirm(null) }}
        >
          <span aria-hidden className="text-base leading-none">{more ? '×' : '•••'}</span>
        </button>
      </div>
      {more && !confirm && (
        <div className="mt-2 flex flex-wrap gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-2">
          <Link href={`/profile/${encodeURIComponent(friend.username)}`} className={cn(ACT_PAPER, 'no-underline')}>
            Profil
          </Link>
          <button type="button" className={ACT_GHOST} onClick={() => setConfirm('remove')}>Usuń ze znajomych</button>
          <button type="button" className={ACT_GHOST} onClick={() => setConfirm('block')}>Zablokuj</button>
        </div>
      )}
      {confirm === 'remove' && (
        <Confirm
          question={`Usunąć ${nameOf(friend)} ze znajomych?`}
          yes="Usuń"
          busy={busy !== null}
          onYes={() => destroy('remove')}
          onNo={() => setConfirm(null)}
        />
      )}
      {confirm === 'block' && (
        <Confirm
          question="Zablokować? Znikniecie sobie z list, bez wyzwań i zaproszeń."
          yes="Zablokuj"
          busy={busy !== null}
          onYes={() => destroy('block')}
          onNo={() => setConfirm(null)}
        />
      )}
    </Card>
  )
}

/* ── Zaproszenia ─────────────────────────────────────────────────────────── */

export function RequestRow({
  entry,
  kind,
  index,
  onChanged,
}: {
  entry: RequestEntry
  kind: 'incoming' | 'outgoing' | 'blocked'
  index: number
  onChanged: () => void
}) {
  const [busy, setBusy] = useState(false)
  const run = async (action: FriendAction) => {
    setBusy(true)
    try {
      if (await runFriendAction(entry, action)) onChanged()
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card index={index} className={kind === 'blocked' ? 'opacity-80' : undefined}>
      <PlayerChip
        player={entry}
        size="md"
        level={entry.level}
        schoolClass={entry.schoolClass}
        badges={kind === 'blocked' ? null : entry.badges}
        href={kind === 'blocked' ? null : undefined}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {kind === 'incoming' && (
          <>
            <button type="button" className={ACT_LIME} disabled={busy} onClick={() => run('accept')}>
              <GGIcon group="fun" name="checkmark" size={16} />
              Akceptuj
            </button>
            <button type="button" className={ACT_GHOST} disabled={busy} onClick={() => run('reject')}>Odrzuć</button>
            <button type="button" className={cn(ACT_GHOST, 'ml-auto')} disabled={busy} onClick={() => run('block')}>Zablokuj</button>
          </>
        )}
        {kind === 'outgoing' && (
          <>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
              <GGIcon group="fun" name="hourglass" size={16} />
              Czeka na odpowiedź
            </span>
            <button type="button" className={cn(ACT_GHOST, 'ml-auto')} disabled={busy} onClick={() => run('cancel')}>Wycofaj</button>
          </>
        )}
        {kind === 'blocked' && (
          <button type="button" className={ACT_PAPER} disabled={busy} onClick={() => run('unblock')}>Odblokuj</button>
        )}
      </div>
    </Card>
  )
}

/* ── Szukaj i Sugestie ───────────────────────────────────────────────────── */

const REASON_COPY = {
  class: (p: SuggestionEntry) => (p.schoolClass ? `Twoja klasa ${p.schoolClass}` : 'Twoja klasa'),
  mutual: (p: SuggestionEntry) => `${p.mutual} ${p.mutual === 1 ? 'wspólny znajomy' : 'wspólnych znajomych'}`,
  recent: () => 'Graliście niedawno',
} as const

const REASON_TONE = {
  class: 'bg-[var(--gg-yellow)] text-[#141118]',
  mutual: 'bg-[var(--gg-cyan)] text-[#141118]',
  recent: 'bg-[var(--gg-purple)] text-white',
} as const

export function PersonRow({
  person,
  relation: initial,
  reasons,
  index,
  onDismiss,
  onChanged,
}: {
  person: SearchEntry | SuggestionEntry
  relation: SearchEntry['relation']
  reasons?: SuggestionEntry['reasons']
  index: number
  /** Suggestions only: "Ukryj". */
  onDismiss?: () => void
  onChanged?: () => void
}) {
  const [relation, setRelation] = useState(initial)
  const [busy, setBusy] = useState(false)

  const add = async () => {
    setBusy(true)
    try {
      const res = await sendFriendRequest(person.id)
      if (!res.ok) { toast.error(res.error); return }
      setRelation(res.accepted ? 'friends' : 'pending_sent')
      toast.success(res.accepted ? 'Jesteście znajomymi!' : 'Zaproszenie wysłane!')
      onChanged?.()
    } finally {
      setBusy(false)
    }
  }
  const run = async (action: FriendAction, next: SearchEntry['relation']) => {
    setBusy(true)
    try {
      if (await runFriendAction(person, action)) {
        setRelation(next)
        onChanged?.()
      }
    } finally {
      setBusy(false)
    }
  }

  const mutualMeta = !reasons && person.mutual > 0
    ? <span className="normal-case tracking-normal">{person.mutual} wspólnych</span>
    : undefined

  return (
    <Card index={index}>
      <PlayerChip
        player={person}
        size="md"
        level={person.level}
        schoolClass={person.schoolClass}
        badges={person.badges}
        meta={mutualMeta}
      />
      {reasons && reasons.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {reasons.map((r) => (
            <span
              key={r}
              className={cn(
                'inline-block -rotate-1 border-2 border-[var(--gg-edge)] px-1.5 py-px font-mono text-[11px] font-bold uppercase tracking-[1px]',
                REASON_TONE[r],
              )}
            >
              {REASON_COPY[r](person as SuggestionEntry)}
            </span>
          ))}
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {relation === 'none' && (
          <button type="button" className={ACT_YELLOW} disabled={busy} onClick={add}>
            <GGIcon group="emoji" name="fist-bump" size={16} />
            Dodaj znajomego
          </button>
        )}
        {relation === 'pending_sent' && (
          <>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
              <GGIcon group="fun" name="hourglass" size={16} />
              Wysłane
            </span>
            <button type="button" className={ACT_GHOST} disabled={busy} onClick={() => run('cancel', 'none')}>Wycofaj</button>
          </>
        )}
        {relation === 'pending_received' && (
          <button type="button" className={ACT_LIME} disabled={busy} onClick={() => run('accept', 'friends')}>
            <GGIcon group="fun" name="checkmark" size={16} />
            Akceptuj zaproszenie
          </button>
        )}
        {relation === 'friends' && (
          <span className="inline-flex -rotate-1 items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]">
            <GGIcon group="fun" name="checkmark" size={14} />
            Znajomy
          </span>
        )}
        {onDismiss && relation === 'none' && (
          <button type="button" className={cn(ACT_GHOST, 'ml-auto')} onClick={onDismiss}>Ukryj</button>
        )}
      </div>
    </Card>
  )
}
