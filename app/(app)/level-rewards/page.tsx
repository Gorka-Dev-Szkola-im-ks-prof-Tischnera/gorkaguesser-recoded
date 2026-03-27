'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import Image from 'next/image'
import { Gift, Loader2, Check, Lock } from 'lucide-react'
import DailyRewardCard from '@/features/daily-rewards/DailyRewardCard'

interface Reward {
  id: number
  name: string
  description: string
  icon: string
  requiredLevel: number
  rewardType: string
  rewardValue: number
  claimed: boolean
  claimable: boolean
}

export default function LevelRewardsPage() {
  const router = useRouter()
  const [rewards, setRewards] = useState<Reward[]>([])
  const [loading, setLoading] = useState(true)
  const [claiming, setClaiming] = useState<number | null>(null)

  useEffect(() => {
    fetch('/api/level-rewards')
      .then((r) => r.json())
      .then((d) => { setRewards(d); setLoading(false) })
  }, [])

  async function handleClaim(reward: Reward) {
    setClaiming(reward.id)
    try {
      const res = await fetch('/api/level-rewards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rewardId: reward.id }),
      })
      const j = await res.json()
      if (res.ok) {
        toast.success(`Odebrano: ${j.reward.value} ${j.reward.type === 'coins' ? 'monet' : 'gemów'}!`)
        setRewards((prev) => prev.map((r) => r.id === reward.id ? { ...r, claimed: true, claimable: false } : r))
        router.refresh()
      } else {
        toast.error(j.error)
      }
    } finally {
      setClaiming(null)
    }
  }

  const claimableCount = rewards.filter((r) => r.claimable).length
  const claimedCount = rewards.filter((r) => r.claimed).length
  const progressPct = rewards.length > 0 ? (claimedCount / rewards.length) * 100 : 0

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 space-y-6">

      {/* Daily reward */}
      <DailyRewardCard />

      <div className="border-t border-slate-800" />

      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center">
          <Gift className="h-5 w-5 text-emerald-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Nagrody za poziomy</h1>
          {claimableCount > 0 ? (
            <p className="text-emerald-400 text-sm font-medium">
              {claimableCount} {claimableCount === 1 ? 'nagroda' : 'nagrody'} do odebrania!
            </p>
          ) : (
            <p className="text-slate-400 text-sm">{claimedCount} / {rewards.length} odebrano</p>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
        </div>
      ) : (
        <div className="relative">
          {/* Timeline track */}
          <div className="absolute left-6 top-6 bottom-6 w-0.5 bg-slate-800" />
          {/* Progress fill */}
          <div
            className="absolute left-6 top-6 w-0.5 bg-gradient-to-b from-emerald-500 to-indigo-500 transition-all duration-700"
            style={{ height: `${progressPct}%` }}
          />

          <div className="space-y-4">
            {rewards.map((reward) => (
              <div key={reward.id} className="relative flex gap-5 items-start">

                {/* Milestone node */}
                <div
                  className={`relative z-10 w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
                    reward.claimed
                      ? 'bg-emerald-500/20 border-2 border-emerald-500'
                      : reward.claimable
                      ? 'bg-indigo-500/20 border-2 border-indigo-500 animate-pulse'
                      : 'bg-slate-800 border-2 border-slate-700'
                  }`}
                >
                  {reward.claimed ? (
                    <Check className="h-5 w-5 text-emerald-400" />
                  ) : reward.claimable ? (
                    <span className="text-xl">{reward.icon}</span>
                  ) : (
                    <Lock className="h-4 w-4 text-slate-600" />
                  )}
                </div>

                {/* Content card */}
                <div
                  className={`flex-1 rounded-xl p-4 border transition-all ${
                    reward.claimable
                      ? 'bg-indigo-500/5 border-indigo-500/30'
                      : reward.claimed
                      ? 'bg-slate-900/40 border-slate-800/30 opacity-65'
                      : 'bg-slate-900 border-slate-800/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <p className="font-semibold text-slate-100">{reward.name}</p>
                        <span className="text-xs font-medium bg-slate-800 text-slate-400 px-2 py-0.5 rounded-full">
                          Poziom {reward.requiredLevel}
                        </span>
                      </div>
                      <p className="text-slate-400 text-sm">{reward.description}</p>
                      <div className={`flex items-center gap-1 text-sm font-semibold mt-1.5 ${reward.rewardType === 'coins' ? 'text-amber-400' : 'text-cyan-400'}`}>
                        <span>+{reward.rewardValue}</span>
                        <Image src={reward.rewardType === 'coins' ? '/icons/Coins_money.png' : '/icons/Diamond_Gems.png'} alt="" width={16} height={16} className="w-4 h-4 object-contain" />
                        <span>{reward.rewardType === 'coins' ? 'monet' : 'gemów'}</span>
                      </div>
                    </div>
                    <div className="flex-shrink-0 pt-0.5">
                      {reward.claimed ? (
                        <span className="flex items-center gap-1 text-xs text-emerald-400 font-medium whitespace-nowrap">
                          <Check className="h-3 w-3" /> Odebrano
                        </span>
                      ) : reward.claimable ? (
                        <button
                          onClick={() => handleClaim(reward)}
                          disabled={claiming === reward.id}
                          className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-all"
                        >
                          {claiming === reward.id && <Loader2 className="h-3 w-3 animate-spin" />}
                          Odbierz
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {rewards.length === 0 && (
              <p className="text-slate-500 text-center py-12">Brak nagród do wyświetlenia.</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
