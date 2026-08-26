'use client'

import { useEffect, useState, useCallback } from 'react'
import Image from 'next/image'
import { CalendarDays, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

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
  return <span className="font-mono">{text}</span>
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
        toast.success(`Odebrano tygodniową nagrodę: ${j.coinsAwarded} 🪙 + ${j.gemsAwarded} 💎!`)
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
    <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-5 flex items-center justify-center h-32">
      <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
    </div>
  )

  return (
    <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <CalendarDays className="h-5 w-5 text-indigo-400" />
        <div>
          <h3 className="font-bold text-slate-100">Tygodniowa nagroda</h3>
          <p className="text-slate-500 text-xs">Co 7 dni — większa nagroda!</p>
        </div>
      </div>

      {/* Reward display */}
      <div className="flex items-center gap-3 bg-slate-800/60 rounded-xl px-4 py-3">
        <div className="flex items-center gap-1.5">
          <Image src="/icons/Coins_money.png" alt="coins" width={24} height={24} className="w-6 h-6 object-contain" />
          <span className="text-2xl font-extrabold text-amber-400">{data.coins}</span>
          <span className="text-slate-400 text-sm">monet</span>
        </div>
        <span className="text-slate-700">+</span>
        <div className="flex items-center gap-1.5">
          <Image src="/icons/Diamond_Gems.png" alt="gems" width={24} height={24} className="w-6 h-6 object-contain" />
          <span className="text-2xl font-extrabold text-cyan-400">{data.gems}</span>
          <span className="text-slate-400 text-sm">gemów</span>
        </div>
      </div>

      {/* 7-day calendar */}
      <div className="grid grid-cols-7 gap-1">
        {DAY_NAMES.map((day, i) => {
          const isToday = i === todayIdx
          const isClaimed = !data.available && data.nextAvailableAt !== null
          const claimedDay = isClaimed && data.nextAvailableAt
            ? (new Date(new Date(data.nextAvailableAt).getTime() - 7 * 86_400_000).getDay() + 6) % 7
            : -1

          return (
            <div
              key={i}
              className={`flex flex-col items-center gap-1 py-2 rounded-lg text-xs font-medium transition-colors
                ${i === claimedDay ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300' :
                  isToday ? 'bg-indigo-500/20 border border-indigo-500/40 text-indigo-300' :
                  'bg-slate-800 text-slate-500'}`}
            >
              <span>{day}</span>
              {i === claimedDay && <span>✓</span>}
              {isToday && i !== claimedDay && <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />}
            </div>
          )
        })}
      </div>

      {/* Action */}
      {data.available ? (
        <button
          onClick={claim}
          disabled={claiming}
          className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/20"
        >
          {claiming ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>🎁</span>}
          Odbierz nagrodę tygodniową
        </button>
      ) : (
        <div className="w-full h-11 rounded-xl bg-slate-800 border-2 border-[var(--gg-edge)] text-slate-500 font-medium flex items-center justify-center gap-2 text-sm">
          Następna za: <Countdown target={data.nextAvailableAt!} />
        </div>
      )}
    </div>
  )
}
