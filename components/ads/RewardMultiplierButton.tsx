'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import Image from 'next/image'
import RewardedAdModal from './RewardedAdModal'

interface RewardMultiplierButtonProps {
  baseCoins: number
  baseGems: number
  gameId: string
  gameType: 'solo' | 'versus'
  multiplierUsedToday: number
  onMultiplied: (bonusCoins: number, bonusGems: number) => void
}

const REWARDED_SLOT_ID = 'REWARDED_SLOT_ID'

export default function RewardMultiplierButton({
  baseCoins,
  baseGems,
  gameId,
  gameType,
  multiplierUsedToday,
  onMultiplied,
}: RewardMultiplierButtonProps) {
  const [open, setOpen] = useState(false)
  const [claimed, setClaimed] = useState(false)

  const bonusCoins = Math.floor(baseCoins * 0.5)
  const bonusGems = Math.floor(baseGems * 0.5)
  const limitReached = multiplierUsedToday >= 3

  async function handleReward() {
    setOpen(false)
    try {
      const res = await fetch('/api/ads/multiplier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameId, gameType, baseCoins, baseGems }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error === 'DAILY_LIMIT_REACHED' ? 'Osiągnięto dzienny limit (3/3).' : 'Błąd serwera.')
        return
      }
      setClaimed(true)
      onMultiplied(data.bonusCoins, data.bonusGems)
      toast.success(`+${data.bonusCoins} monet i +${data.bonusGems} gemów dodane!`)
    } catch {
      toast.error('Błąd połączenia.')
    }
  }

  if (claimed) return null

  if (limitReached) {
    return (
      <div className="w-full rounded-xl border-2 border-[var(--gg-edge)] bg-slate-900/50 px-4 py-3 flex items-center justify-between gap-3 opacity-50">
        <span className="text-sm text-slate-500">Limit mnożnika wyczerpany (3/3)</span>
        <span className="text-xs text-slate-600">×1.5</span>
      </div>
    )
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="w-full rounded-xl border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 active:bg-indigo-500/30 px-4 py-3 flex items-center justify-between gap-3 transition-colors group"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-lg shrink-0">▶</span>
          <div className="text-left min-w-0">
            <p className="text-sm font-semibold text-slate-200">Pomnóż nagrody ×1.5</p>
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              {bonusCoins > 0 && (
                <>
                  <Image src="/icons/Coins_money.png" alt="coins" width={12} height={12} className="w-3 h-3 object-contain" />
                  <span>+{bonusCoins}</span>
                </>
              )}
              {bonusCoins > 0 && bonusGems > 0 && <span className="text-slate-700">·</span>}
              {bonusGems > 0 && (
                <>
                  <Image src="/icons/Diamond_Gems.png" alt="gems" width={12} height={12} className="w-3 h-3 object-contain" />
                  <span>+{bonusGems}</span>
                </>
              )}
              <span className="text-slate-600">· obejrzyj reklamę</span>
            </p>
          </div>
        </div>
        <div className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-500/30 text-amber-400 text-sm font-black">
          ×1.5
        </div>
      </button>

      {open && (
        <RewardedAdModal
          adSlotId={REWARDED_SLOT_ID}
          rewardLabel={`×1.5 nagrody (+${bonusCoins > 0 ? bonusCoins + ' monet' : ''}${bonusCoins > 0 && bonusGems > 0 ? ', ' : ''}${bonusGems > 0 ? bonusGems + ' gemów' : ''})`}
          onReward={handleReward}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
