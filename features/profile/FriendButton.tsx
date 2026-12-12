'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { GGButton, GGIcon } from '@/components/gg'
import { ggIcon } from '@/lib/ggAssets'

type FriendStatus = 'none' | 'pending_sent' | 'pending_received' | 'friends'

interface Props {
  targetUserId: number
  initialStatus: FriendStatus
}

export default function FriendButton({ targetUserId, initialStatus }: Props) {
  const [status, setStatus] = useState<FriendStatus>(initialStatus)
  const [loading, setLoading] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)

  async function sendRequest() {
    setLoading(true)
    try {
      const res = await fetch(`/api/friends/${targetUserId}`, { method: 'POST' })
      const j = await res.json().catch(() => ({}))
      if (res.ok && j.accepted) {
        // They had already invited us, so the server accepted theirs.
        setStatus('friends')
        toast.success('Jesteście znajomymi!')
      } else if (res.ok) {
        setStatus('pending_sent')
        toast.success('Zaproszenie wysłane!')
      } else {
        toast.error(j.error ?? 'Nie udało się wysłać zaproszenia')
      }
    } finally {
      setLoading(false)
    }
  }

  async function respond(action: 'accept' | 'reject') {
    setLoading(true)
    try {
      const res = await fetch(`/api/friends/${targetUserId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      })
      if (res.ok) {
        setStatus(action === 'accept' ? 'friends' : 'none')
        toast.success(action === 'accept' ? 'Zaakceptowano zaproszenie!' : 'Odrzucono zaproszenie')
      } else {
        const j = await res.json()
        toast.error(j.error)
      }
    } finally {
      setLoading(false)
    }
  }

  async function removeFriend() {
    setLoading(true)
    try {
      const res = await fetch(`/api/friends/${targetUserId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'remove' }),
      })
      if (res.ok) {
        setStatus('none')
        setConfirmRemove(false)
        toast.success('Usunięto ze znajomych')
      } else {
        const j = await res.json()
        toast.error(j.error)
      }
    } finally {
      setLoading(false)
    }
  }

  if (status === 'none') {
    return (
      <GGButton onClick={sendRequest} disabled={loading} size="sm" className="text-sm">
        <GGIcon group="emoji" name="fist-bump" size={18} />
        Dodaj znajomego
      </GGButton>
    )
  }

  if (status === 'pending_sent') {
    return (
      <span className="inline-flex items-center gap-2 border-[3px] border-dashed border-[var(--gg-sketch)] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
        <GGIcon group="fun" name="hourglass" size={16} />
        Oczekuje…
      </span>
    )
  }

  if (status === 'pending_received') {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => respond('accept')}
          disabled={loading}
          className="inline-flex cursor-pointer items-center gap-2 -rotate-1 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-4 py-2 font-display text-sm uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),4px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggIcon('fun', 'checkmark')} alt="" aria-hidden draggable={false} className="w-[18px]" />
          Akceptuj
        </button>
        <button
          type="button"
          onClick={() => respond('reject')}
          disabled={loading}
          className="inline-flex cursor-pointer items-center gap-2 border-[3px] border-dashed border-[var(--gg-sketch)] bg-transparent px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggIcon('fun', 'cross')} alt="" aria-hidden draggable={false} className="w-4" />
          Odrzuć
        </button>
      </div>
    )
  }

  // friends
  if (confirmRemove) {
    return (
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="font-hand text-[19px] text-[var(--gg-muted)]">na pewno?</span>
        <button
          type="button"
          onClick={removeFriend}
          disabled={loading}
          className="inline-flex cursor-pointer items-center gap-1.5 -rotate-1 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3.5 py-1.5 font-display text-[13px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
          style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
        >
          Usuń
        </button>
        <button
          type="button"
          onClick={() => setConfirmRemove(false)}
          className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
        >
          Anuluj
        </button>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={() => setConfirmRemove(true)}
      className="inline-flex cursor-pointer items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-4 py-2 font-ui text-sm font-bold uppercase tracking-[0.5px] text-[var(--gg-ink)] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-[3px]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={ggIcon('fun', 'checkmark')} alt="" aria-hidden draggable={false} className="w-[18px]" />
      Znajomy
    </button>
  )
}
