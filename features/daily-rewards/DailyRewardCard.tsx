'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { GGSurface, GGButton, GGNum, GGMeta, GGIcon, GGCurrencyIcon } from '@/components/gg'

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

  return <span className="font-mono font-bold">{text}</span>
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

  if (!data) return compact ? (
    <div className="flex h-14 items-center justify-center border-[3px] border-[var(--gg-edge)] bg-black/35 px-4">
      <Loader2 className="h-5 w-5 animate-spin text-[var(--gg-yellow)]" />
    </div>
  ) : (
    <GGSurface tilt="l" className="flex h-32 items-center justify-center p-5">
      <Loader2 className="h-5 w-5 animate-spin text-[var(--gg-pink)]" />
    </GGSurface>
  )

  const streakDisplay = data.available ? data.streak + 1 : data.streak
  const bonusDisplay = Math.min(50, Math.min(streakDisplay, 10) * 5)

  // Compact horizontal strip (for battle pass banner) — sits on the grain hero,
  // so it stays dark-on-dark whichever colour scheme is active.
  if (compact) {
    return (
      <div className="relative flex items-center gap-3 border-[3px] border-[var(--gg-edge)] bg-black/40 px-4 py-3 shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)]">
        <AnimatePresence>
          {floats.map((f) => (
            <motion.div key={f.id} initial={{ opacity: 1, y: 0, x: '-50%' }} animate={{ opacity: 0, y: -40 }} transition={{ duration: 1, ease: 'easeOut' }}
              className="absolute left-1/2 bottom-8 flex items-center gap-1 pointer-events-none z-50">
              <GGNum className={f.type === 'coins' ? 'text-lg text-[var(--gg-yellow)]' : 'text-lg text-[var(--gg-cyan)]'}>+{f.amount}</GGNum>
              <GGCurrencyIcon kind={f.type} size={14} />
            </motion.div>
          ))}
        </AnimatePresence>
        <span className={`flex shrink-0 items-center gap-1.5 border-2 border-[var(--gg-edge)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_rgb(0_0_0_/_0.4)] ${data.streak > 0 ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-deep)] text-[#9587ae]'}`}>
          <GGIcon group="nature" name="fire" size={13} />
          {streakDisplay}
        </span>
        <span className="shrink-0 font-mono text-[10px] font-bold uppercase tracking-[2px] text-[#CDB9F2]">Codzienna</span>
        {bonusDisplay > 0 && (
          <span className="shrink-0 font-mono text-[10px] font-bold tracking-[1px] text-[var(--gg-lime)]">+{bonusDisplay}%</span>
        )}
        <span className="flex-1" />
        {data.available ? (
          <button onClick={claim} disabled={claiming}
            className="flex shrink-0 cursor-pointer items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3 py-1.5 font-display text-[13px] uppercase tracking-[1px] text-[#141118] shadow-[2px_3px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60">
            {claiming ? <Loader2 className="h-3 w-3 animate-spin" /> : (
              <>
                <GGCurrencyIcon kind="coins" size={13} />
                <GGNum className="text-sm">{data.totalCoins}</GGNum>
              </>
            )}
          </button>
        ) : (
          <span className="shrink-0 border-2 border-dashed border-[#5E4F7C] px-2.5 py-1 font-mono text-[10px] font-bold text-[#CDB9F2]">
            <Countdown target={data.nextAvailableAt!} />
          </span>
        )}
      </div>
    )
  }

  return (
    <GGSurface tilt="l" className="relative p-5 space-y-4">

      {/* Floating reward animations */}
      <AnimatePresence>
        {floats.map((f) => (
          <motion.div
            key={f.id}
            initial={{ opacity: 1, y: 0, x: '-50%' }}
            animate={{ opacity: 0, y: -72 }}
            transition={{ duration: 1.1, ease: 'easeOut' }}
            className="absolute left-1/2 bottom-14 flex items-center gap-1.5 pointer-events-none z-50"
          >
            <GGNum className={f.type === 'coins' ? 'text-2xl text-[var(--gg-yellow)]' : 'text-2xl text-[var(--gg-cyan)]'}>
              +{f.amount}
            </GGNum>
            <GGCurrencyIcon kind={f.type} size={20} />
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <GGIcon group="nature" name="fire" size={30} />
          <div>
            <h3 className="font-display text-lg uppercase tracking-[1px] text-[var(--gg-ink)]">Codzienna nagroda</h3>
            <GGMeta className="mt-0.5">Wróć każdego dnia!</GGMeta>
          </div>
        </div>
        <div className="text-right">
          <span className={`gg-tape ${data.streak > 0 ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-track)] text-[var(--gg-meta)]'}`}>
            Seria: {data.streak} {data.streak === 1 ? 'dzień' : 'dni'}
          </span>
          {bonusDisplay > 0 && (
            <p className="mt-1.5 font-mono text-[10px] font-bold tracking-[1px] text-[var(--gg-lime)]">+{bonusDisplay}% bonus</p>
          )}
        </div>
      </div>

      {/* Reward amount */}
      <div className="gg-graph flex items-center gap-3 border-[3px] border-[var(--gg-edge)] px-4 py-3">
        <GGCurrencyIcon kind="coins" size={28} />
        <div className="flex items-baseline gap-2">
          {data.bonusPct > 0 ? (
            <>
              <span className="font-mono text-xs font-bold text-[var(--gg-meta)] line-through">{data.baseCoins}</span>
              <span className="font-mono text-xs font-bold text-[var(--gg-lime)]">+{data.bonusPct}%</span>
              <GGNum className="text-3xl text-[var(--gg-yellow)]" style={{ textShadow: '2px 2px 0 var(--gg-shadow)' }}>{data.totalCoins}</GGNum>
            </>
          ) : (
            <GGNum className="text-3xl text-[var(--gg-yellow)]" style={{ textShadow: '2px 2px 0 var(--gg-shadow)' }}>{data.totalCoins}</GGNum>
          )}
          <GGMeta className="inline">monet</GGMeta>
        </div>

        {/* Gem milestone bonus preview */}
        {data.gemsOnClaim > 0 && (
          <span className="ml-auto flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-2 py-1 shadow-[2px_2px_0_var(--gg-shadow)]">
            <GGNum className="text-sm text-[#141118]">+{data.gemsOnClaim}</GGNum>
            <GGCurrencyIcon kind="gems" size={14} />
          </span>
        )}
      </div>

      {/* Streak bar — 10 hard-cut segments */}
      <div className="space-y-2">
        <div className="flex gap-1">
          {Array.from({ length: 10 }, (_, i) => {
            const filled = i < Math.min(data.streak, 10)
            const isCurrent = i === Math.min(data.streak, 9) && data.available
            const isMilestone = (i + 1) % 5 === 0
            return (
              <div key={i} className="relative flex-1">
                <div
                  className="h-2.5 border-2 border-[var(--gg-edge)] transition-colors duration-300"
                  style={{
                    background: filled
                      ? 'var(--gg-yellow)'
                      : isCurrent
                      ? 'repeating-linear-gradient(45deg,var(--gg-pink) 0 6px,var(--gg-orange) 6px 12px)'
                      : 'var(--gg-track)',
                    animation: isCurrent && !filled ? 'ggpulse 1.6s ease-in-out infinite' : undefined,
                  }}
                />
                {isMilestone && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <GGCurrencyIcon kind="gems" size={10} className="opacity-60" />
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <div className="flex justify-between">
          <GGMeta>Dzień 1</GGMeta>
          <GGMeta>+50% (dzień 10)</GGMeta>
        </div>
      </div>

      {/* Action */}
      {data.available ? (
        <GGButton
          onClick={claim}
          disabled={claiming}
          size="sm"
          className="w-full rotate-0 bg-[var(--gg-lime)] text-[#141118]"
          style={{ textShadow: 'none' }}
        >
          {claiming ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="fun" name="gift" size={18} />}
          Odbierz {data.totalCoins} monet{data.gemsOnClaim > 0 ? ` + ${data.gemsOnClaim} gemów` : ''}
        </GGButton>
      ) : (
        <div className="flex h-11 items-center justify-center gap-2 border-[3px] border-dashed border-[var(--gg-sketch)] font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)]">
          Następna za: <Countdown target={data.nextAvailableAt!} />
        </div>
      )}
    </GGSurface>
  )
}
