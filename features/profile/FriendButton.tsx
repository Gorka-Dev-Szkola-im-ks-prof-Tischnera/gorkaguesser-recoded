'use client'

import { useState } from 'react'
import { UserPlus, Clock, UserCheck, UserX, Check, X } from 'lucide-react'
import { toast } from 'sonner'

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
      if (res.ok) {
        setStatus('pending_sent')
        toast.success('Zaproszenie wysłane!')
      } else {
        const j = await res.json()
        toast.error(j.error)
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
      <button
        onClick={sendRequest}
        disabled={loading}
        className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-all"
      >
        <UserPlus className="h-4 w-4" />
        Dodaj znajomego
      </button>
    )
  }

  if (status === 'pending_sent') {
    return (
      <button disabled className="flex items-center gap-2 bg-slate-800 text-slate-400 text-sm font-medium px-4 py-2 rounded-xl opacity-70 cursor-not-allowed">
        <Clock className="h-4 w-4" />
        Oczekuje…
      </button>
    )
  }

  if (status === 'pending_received') {
    return (
      <div className="flex items-center gap-2">
        <button
          onClick={() => respond('accept')}
          disabled={loading}
          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold px-3 py-2 rounded-xl transition-all"
        >
          <Check className="h-4 w-4" />
          Akceptuj
        </button>
        <button
          onClick={() => respond('reject')}
          disabled={loading}
          className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium px-3 py-2 rounded-xl transition-all"
        >
          <X className="h-4 w-4" />
          Odrzuć
        </button>
      </div>
    )
  }

  // friends
  if (confirmRemove) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-xs text-slate-400">Na pewno?</span>
        <button
          onClick={removeFriend}
          disabled={loading}
          className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
        >
          <UserX className="h-3.5 w-3.5" />
          Usuń
        </button>
        <button
          onClick={() => setConfirmRemove(false)}
          className="text-xs text-slate-500 hover:text-slate-300 px-2 py-1.5 transition-colors"
        >
          Anuluj
        </button>
      </div>
    )
  }

  return (
    <button
      onClick={() => setConfirmRemove(true)}
      className="flex items-center gap-2 bg-slate-800 hover:bg-rose-950 hover:text-rose-400 border-2 border-[var(--gg-edge)] hover:border-rose-800 text-slate-300 text-sm font-medium px-4 py-2 rounded-xl transition-all"
    >
      <UserCheck className="h-4 w-4 text-emerald-400" />
      Znajomy
    </button>
  )
}
