'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { motion, AnimatePresence } from 'framer-motion'
import { Flame, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

interface DailyData {
  available: boolean
  streak: number
  bonusPct: number
  baseCoins: number
  totalCoins: number
  gemsOnClaim: number
  nextAvailableAt: string | null
}

interface FloatItem {
  id: number
  amount: number
  type: 'coins' | 'gems'
}

function Countdown({ target }: { target: string }) {
  const [text, setText] = useState('')

  useEffect(() => {
    function update() {
      const diff = new Date(target).getTime() - Date.now()
      if (diff <= 0) { setText('Dostępna!'); return }
      const h = Math.floor(diff / 3_600_000)
      const m = Math.floor((diff % 3_600_000) / 60_000)
      const s = Math.floor((diff % 60_000) / 1000)
      setText(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`)
    }
    update()
    const id = setInterval(update, 1000)
    return () => clearInterval(id)
  }, [target])

  return <span className="font-mono">{text}</span>
}

export default function DailyRewardCard({ compact = false }: { compact?: boolean }) {
  const router = useRouter()
  const [data, setData] = useState<DailyData | null>(null)
  const [claiming, setClaiming] = useState(false)
  const [floats, setFloats] = useState<FloatItem[]>([])
  const floatIdRef = useRef(0)

  const fetchData = useCallback(async () => {
    const res = await fetch('/api/rewards/daily')
    if (res.ok) setData(await res.json())
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  function spawnFloat(amount: number, type: 'coins' | 'gems') {
    const id = ++floatIdRef.current
    setFloats((prev) => [...prev, { id, amount, type }])
    setTimeout(() => setFloats((prev) => prev.filter((f) => f.id !== id)), 1200)
  }

  async function claim() {
    setClaiming(true)
    try {
      const res = await fetch('/api/rewards/daily', { method: 'POST' })
      const j = await res.json()
      if (res.ok) {
        spawnFloat(j.coinsAwarded, 'coins')
        if (j.gemsAwarded > 0) {
          setTimeout(() => spawnFloat(j.gemsAwarded, 'gems'), 200)
        }
        const gemMsg = j.gemsAwarded > 0 ? ` + ${j.gemsAwarded} 💎` : ''
        toast.success(`Odebrano ${j.coinsAwarded} monet${gemMsg}! Seria: ${j.newStreak} ${j.newStreak === 1 ? 'dzień' : 'dni'}`)
        fetchData()
        router.refresh()
      } else {
        toast.error(j.error)
      }
    } finally {
      setClaiming(false)
    }
  }

  if (!data) return (
    <div className={`bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl flex items-center justify-center ${compact ? 'h-14 px-4' : 'p-5 h-32'}`}>
      <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
    </div>
  )

  const streakDisplay = data.available ? data.streak + 1 : data.streak
  const bonusDisplay = Math.min(50, Math.min(streakDisplay, 10) * 5)

  // Compact horizontal strip (for battle pass banner)
  if (compact) {
    return (
      <div className="relative bg-black/30 border border-white/10 rounded-xl px-4 py-3 flex items-center gap-3 backdrop-blur-sm">
        <AnimatePresence>
          {floats.map((f) => (
            <motion.div key={f.id} initial={{ opacity: 1, y: 0, x: '-50%' }} animate={{ opacity: 0, y: -40 }} transition={{ duration: 1, ease: 'easeOut' }}
              className="absolute left-1/2 bottom-8 flex items-center gap-1 font-bold text-sm pointer-events-none z-50">
              <span className={f.type === 'coins' ? 'text-amber-400' : 'text-cyan-400'}>+{f.amount}</span>
              <Image src={f.type === 'coins' ? '/icons/Coins_money.png' : '/icons/Diamond_Gems.png'} alt="" width={14} height={14} className="w-3.5 h-3.5 object-contain" />
            </motion.div>
          ))}
        </AnimatePresence>
        <div className={`flex items-center gap-1.5 shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold ${data.streak > 0 ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-800 text-slate-500'}`}>
          <Flame className="h-3.5 w-3.5" />
          {streakDisplay}
        </div>
        <div className="text-slate-400 text-xs shrink-0">Codzienna</div>
        {bonusDisplay > 0 && <span className="text-emerald-400 text-xs font-semibold shrink-0">+{bonusDisplay}%</span>}
        <div className="flex-1" />
        {data.available ? (
          <button onClick={claim} disabled={claiming}
            className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-all shrink-0">
            {claiming ? <Loader2 className="h-3 w-3 animate-spin" /> : <>🎁 <span>{data.totalCoins}</span><Image src="/icons/Coins_money.png" alt="" width={12} height={12} className="w-3 h-3 object-contain" /></>}
          </button>
        ) : (
          <div className="text-slate-500 text-xs font-mono shrink-0">
            <Countdown target={data.nextAvailableAt!} />
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="relative bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-5 space-y-4">

      {/* Floating reward animations */}
      <AnimatePresence>
        {floats.map((f) => (
          <motion.div
            key={f.id}
            initial={{ opacity: 1, y: 0, x: '-50%' }}
            animate={{ opacity: 0, y: -72 }}
            transition={{ duration: 1.1, ease: 'easeOut' }}
            className="absolute left-1/2 bottom-14 flex items-center gap-1.5 font-bold text-lg pointer-events-none z-50"
          >
            <span className={f.type === 'coins' ? 'text-amber-400' : 'text-cyan-400'}>
              +{f.amount}
            </span>
            <Image
              src={f.type === 'coins' ? '/icons/Coins_money.png' : '/icons/Diamond_Gems.png'}
              alt=""
              width={20}
              height={20}
              className="w-5 h-5 object-contain"
            />
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl">🔥</span>
          <div>
            <h3 className="font-bold text-slate-100">Codzienna nagroda</h3>
            <p className="text-slate-500 text-xs">Wróć każdego dnia!</p>
          </div>
        </div>
        <div className="text-right">
          <div className={`flex items-center gap-1 text-sm font-bold px-2.5 py-1 rounded-full ${data.streak > 0 ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-slate-800 text-slate-500'}`}>
            <Flame className="h-3.5 w-3.5" />
            Seria: {data.streak} {data.streak === 1 ? 'dzień' : 'dni'}
          </div>
          {bonusDisplay > 0 && (
            <p className="text-xs text-emerald-400 mt-0.5 text-right font-semibold">+{bonusDisplay}% bonus</p>
          )}
        </div>
      </div>

      {/* Reward amount */}
      <div className="flex items-center gap-2 bg-slate-800/60 rounded-xl px-4 py-3">
        <Image src="/icons/Coins_money.png" alt="coins" width={28} height={28} className="w-7 h-7 object-contain" />
        <div className="flex items-baseline gap-1.5">
          {data.bonusPct > 0 ? (
            <>
              <span className="text-slate-500 text-sm line-through">{data.baseCoins}</span>
              <span className="text-slate-400 text-sm">+{data.bonusPct}%</span>
              <span className="text-2xl font-extrabold text-amber-400">{data.totalCoins}</span>
            </>
          ) : (
            <span className="text-2xl font-extrabold text-amber-400">{data.totalCoins}</span>
          )}
          <span className="text-slate-400 text-sm">monet</span>
        </div>

        {/* Gem milestone bonus preview */}
        {data.gemsOnClaim > 0 && (
          <div className="ml-auto flex items-center gap-1 bg-cyan-500/10 border border-cyan-500/20 rounded-lg px-2 py-1">
            <span className="text-xs font-bold text-cyan-300">+{data.gemsOnClaim}</span>
            <Image src="/icons/Diamond_Gems.png" alt="gems" width={14} height={14} className="w-3.5 h-3.5 object-contain" />
          </div>
        )}
      </div>

      {/* Streak bar — 10 segments */}
      <div className="space-y-1.5">
        <div className="flex gap-1">
          {Array.from({ length: 10 }, (_, i) => {
            const filled = i < Math.min(data.streak, 10)
            const isCurrent = i === Math.min(data.streak, 9) && data.available
            const isMilestone = (i + 1) % 5 === 0
            return (
              <div key={i} className="relative flex-1">
                <div
                  className={`h-2 rounded-full transition-all duration-300 ${
                    filled
                      ? 'bg-amber-500'
                      : isCurrent
                      ? 'bg-amber-500/40 animate-pulse'
                      : 'bg-slate-800'
                  }`}
                />
                {isMilestone && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Image src="/icons/Diamond_Gems.png" alt="" width={10} height={10} className="w-2.5 h-2.5 object-contain opacity-50" />
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <div className="flex justify-between text-xs text-slate-600">
          <span>Dzień 1</span>
          <span>+50% (dzień 10)</span>
        </div>
      </div>

      {/* Action */}
      {data.available ? (
        <button
          onClick={claim}
          disabled={claiming}
          className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
        >
          {claiming ? <Loader2 className="h-4 w-4 animate-spin" /> : <span>🎁</span>}
          Odbierz {data.totalCoins} monet{data.gemsOnClaim > 0 ? ` + ${data.gemsOnClaim} gemów` : ''}
        </button>
      ) : (
        <div className="w-full h-11 rounded-xl bg-slate-800 border-2 border-[var(--gg-edge)] text-slate-500 font-medium flex items-center justify-center gap-2 text-sm">
          Następna za: <Countdown target={data.nextAvailableAt!} />
        </div>
      )}
    </div>
  )
}
