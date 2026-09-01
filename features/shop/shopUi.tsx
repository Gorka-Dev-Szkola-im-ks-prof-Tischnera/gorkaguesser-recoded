'use client'

import { useEffect, useState } from 'react'
import { GGCurrencyIcon, GGIcon } from '@/components/gg'

export function useCountdown(targetIso: string) {
  const [timeLeft, setTimeLeft] = useState('')
  useEffect(() => {
    function update() {
      const diff = new Date(targetIso).getTime() - Date.now()
      if (diff <= 0) { setTimeLeft('Wygasło'); return }
      const h = Math.floor(diff / 3600000)
      const m = Math.floor((diff % 3600000) / 60000)
      const s = Math.floor((diff % 60000) / 1000)
      setTimeLeft(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`)
    }
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [targetIso])
  return timeLeft
}

export function CountdownBadge({ until }: { until: string }) {
  const t = useCountdown(until)
  return (
    <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-0.5 font-mono text-[10px] font-bold tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
      <GGIcon group="fun" name="hourglass" size={12} /> {t}
    </span>
  )
}

export function CurrencyIcon({ currency, size = 14 }: { currency: string; size?: number }) {
  return <GGCurrencyIcon kind={currency === 'coins' ? 'coins' : 'gems'} size={size} />
}
