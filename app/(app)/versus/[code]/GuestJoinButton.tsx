'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ggIcon } from '@/lib/ggAssets'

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
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2">
        <div className="relative">
          <input
            value={nick}
            onChange={(e) => { setNick(e.target.value); setError('') }}
            onKeyDown={(e) => e.key === 'Enter' && join()}
            placeholder="TWÓJ NICK…"
            maxLength={20}
            aria-label="Twój nick"
            className={`w-full border-[3px] border-dashed bg-[var(--gg-paper)] px-3.5 py-2.5 font-mono text-[12px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] outline-none transition-colors duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)] ${
              error ? 'border-solid border-[var(--gg-pink)]' : 'border-[var(--gg-sketch)]'
            }`}
          />
          {nick.trim() && (
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[10px] font-bold text-[var(--gg-meta)]">
              #guest
            </span>
          )}
        </div>
        <button
          onClick={join}
          className="flex w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-4 py-2.5 font-display text-sm uppercase tracking-[1px] text-[#141118] shadow-[3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggIcon('emoji', 'ghost')} alt="" aria-hidden draggable={false} className="w-[18px]" />
          Graj jako gość
        </button>
      </div>
      {error && <p className="m-0 pl-1 font-ui text-xs font-bold text-[var(--gg-pink)]">{error}</p>}
    </div>
  )
}
