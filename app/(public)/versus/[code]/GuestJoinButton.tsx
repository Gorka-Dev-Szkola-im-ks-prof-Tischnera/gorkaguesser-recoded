'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function GuestJoinButton({ code }: { code: string }) {
  const router = useRouter()
  const [nick, setNick] = useState('')
  const [error, setError] = useState('')

  function join() {
    const trimmed = nick.trim()
    if (!trimmed) {
      setError('Wpisz nick')
      return
    }
    const username = `${trimmed}#guest`
    router.push(`/versus?join=${code}&guest=${encodeURIComponent(username)}`)
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <input
            value={nick}
            onChange={(e) => { setNick(e.target.value); setError('') }}
            onKeyDown={(e) => e.key === 'Enter' && join()}
            placeholder="Twój nick..."
            maxLength={20}
            className="w-full rounded-xl px-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none"
            style={{ background: 'rgba(255,255,255,0.06)', border: error ? '1px solid rgba(239,68,68,0.5)' : '1px solid rgba(255,255,255,0.1)' }}
          />
          {nick.trim() && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-600 pointer-events-none">
              #guest
            </span>
          )}
        </div>
        <button
          onClick={join}
          className="px-4 py-2.5 rounded-xl font-semibold text-sm text-slate-300 hover:text-slate-100 transition-colors whitespace-nowrap"
          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}
        >
          Graj jako gość
        </button>
      </div>
      {error && <p className="text-xs text-rose-400 pl-1">{error}</p>}
    </div>
  )
}
