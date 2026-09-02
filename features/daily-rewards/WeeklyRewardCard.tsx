'use client'

import { useEffect, useState, useCallback } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { GGSurface, GGButton, GGNum, GGMeta, GGIcon, GGCurrencyIcon } from '@/components/gg'
import { ggRewardToast } from '@/components/gg/GGRewardToast'

interface WeeklyData {
  available: boolean
  nextAvailableAt: string | null
  coins: number
  gems: number
}

const DAY_NAMES = ['Pon', 'Wt', 'Śr', 'Czw', 'Pt', 'Sob', 'Nie']

function Countdown({ target }: { target: string }) {
  const [text, setText] = useState('')
  useEffect(() => {
    function update() {
      const diff = new Date(target).getTime() - Date.now()
      if (diff <= 0) { setText('Dostępna!'); return }
      const d = Math.floor(diff / 86_400_000)
      const h = Math.floor((diff % 86_400_000) / 3_600_000)
      const m = Math.floor((diff % 3_600_000) / 60_000)
      const s = Math.floor((diff % 60_000) / 1000)
      setText(d > 0 ? `${d}d ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}` : `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`)
    }
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [target])
  return <span className="font-mono font-bold">{text}</span>
}

export default function WeeklyRewardCard() {
  const [data, setData] = useState<WeeklyData | null>(null)
  const [claiming, setClaiming] = useState(false)

  const fetchData = useCallback(async () => {
    const res = await fetch('/api/rewards/weekly')
    if (res.ok) setData(await res.json())
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  async function claim() {
    setClaiming(true)
    try {
      const res = await fetch('/api/rewards/weekly', { method: 'POST' })
      const j = await res.json()
      if (res.ok) {
        ggRewardToast({
          tape: 'Tygodniówka',
          title: 'Nagroda odebrana!',
          note: 'Wróć za 7 dni po kolejną',
          coins: j.coinsAwarded,
          gems: j.gemsAwarded,
          art: 'chestGoldBurst',
        })
        fetchData()
      } else {
        toast.error(j.error)
      }
    } finally {
      setClaiming(false)
    }
  }

  // Current weekday index (0=Mon…6=Sun)
  const todayIdx = (new Date().getDay() + 6) % 7

  if (!data) return (
    <GGSurface tilt="r" className="flex h-32 items-center justify-center p-5">
      <Loader2 className="h-6 w-6 animate-spin text-[var(--gg-pink)]" />
    </GGSurface>
  )

  return (
    <GGSurface tilt="r" className="p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <GGIcon group="fun" name="treasure-chest" size={44} />
        <div>
          <h3 className="font-display text-lg uppercase tracking-[1px] text-[var(--gg-ink)]">Tygodniówka</h3>
          <GGMeta className="mt-0.5">Co 7 dni — większa nagroda!</GGMeta>
        </div>
      </div>

      {/* Reward display */}
      <div className="gg-graph flex flex-wrap items-center gap-3 border-[3px] border-[var(--gg-edge)] px-4 py-3">
        <span className="flex items-baseline gap-2">
          <GGCurrencyIcon kind="coins" size={24} className="self-center" />
          <GGNum className="text-3xl text-[var(--gg-yellow)]" style={{ textShadow: '2px 2px 0 var(--gg-shadow)' }}>{data.coins}</GGNum>
          <GGMeta className="inline">monet</GGMeta>
        </span>
        <span className="font-mono text-sm font-bold text-[var(--gg-meta)]">+</span>
        <span className="flex items-baseline gap-2">
          <GGCurrencyIcon kind="gems" size={24} className="self-center" />
          <GGNum className="text-3xl text-[var(--gg-cyan)]" style={{ textShadow: '2px 2px 0 var(--gg-shadow)' }}>{data.gems}</GGNum>
          <GGMeta className="inline">gemów</GGMeta>
        </span>
      </div>

      {/* 7-day calendar */}
      <div className="grid grid-cols-7 gap-1.5">
        {DAY_NAMES.map((day, i) => {
          const isToday = i === todayIdx
          const isClaimed = !data.available && data.nextAvailableAt !== null
          const claimedDay = isClaimed && data.nextAvailableAt
            ? (new Date(new Date(data.nextAvailableAt).getTime() - 7 * 86_400_000).getDay() + 6) % 7
            : -1

          return (
            <div
              key={i}
              className={`flex flex-col items-center gap-1 border-2 border-[var(--gg-edge)] py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] ${
                i === claimedDay ? 'bg-[var(--gg-lime)] text-[#141118] -rotate-1' :
                isToday ? 'bg-[var(--gg-yellow)] text-[#141118] rotate-1' :
                'bg-[var(--gg-track)] text-[var(--gg-meta)]'
              }`}
            >
              <span>{day}</span>
              {i === claimedDay && <span aria-hidden>✓</span>}
              {isToday && i !== claimedDay && <span aria-hidden className="h-1.5 w-1.5 bg-[#141118]" />}
            </div>
          )
        })}
      </div>

      {/* Action */}
      {data.available ? (
        <GGButton onClick={claim} disabled={claiming} size="sm" className="w-full rotate-0">
          {claiming ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="fun" name="gift" size={18} />}
          Odbierz nagrodę tygodniową
        </GGButton>
      ) : (
        <div className="flex h-11 items-center justify-center gap-2 border-[3px] border-dashed border-[var(--gg-sketch)] font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
          Następna za: <Countdown target={data.nextAvailableAt!} />
        </div>
      )}
    </GGSurface>
  )
}
