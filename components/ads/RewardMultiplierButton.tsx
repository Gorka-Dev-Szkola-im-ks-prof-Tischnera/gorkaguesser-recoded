'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import RewardedAdModal, { rewardedAdsAvailable } from './RewardedAdModal'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { adSlot } from '@/lib/adSlots'
import { GGMeta, GGNum } from '@/components/gg'
import { ggRewardToast } from '@/components/gg/GGRewardToast'

interface RewardMultiplierButtonProps {
  baseCoins: number
  baseGems: number
  gameId: string
  gameType: 'solo' | 'versus'
  multiplierUsedToday: number
  onMultiplied: (bonusCoins: number, bonusGems: number) => void
}

// The real numeric slot from the AdSense dashboard, or null when it is not
// configured for this deployment. See lib/adSlots.ts.
const REWARDED_SLOT_ID = adSlot('rewarded')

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
      ggRewardToast({
        tape: 'Mnożnik ×1.5',
        title: 'Bonus dopisany!',
        coins: data.bonusCoins,
        gems: data.bonusGems,
        art: 'boostPotionCoins',
      })
    } catch {
      toast.error('Błąd połączenia.')
    }
  }

  // No rewarded unit configured for this build (and not development): there
  // is no ad to watch, so there is no button promising one.
  if (claimed || !rewardedAdsAvailable(REWARDED_SLOT_ID)) return null

  if (limitReached) {
    return (
      <div className="flex w-full items-center justify-between gap-3 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-4 py-3 opacity-60">
        <GGMeta>Limit mnożnika wyczerpany (3/3)</GGMeta>
        <GGNum className="text-[15px] text-[var(--gg-meta)]">×1.5</GGNum>
      </div>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="gg-lift flex w-full -rotate-[0.4deg] cursor-pointer items-center justify-between gap-3 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-4 py-3 text-left shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]"
      >
        <span className="flex min-w-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ggIcon('ui', 'play')} alt="" aria-hidden draggable={false} className="w-10 flex-none select-none" />
          <span className="min-w-0">
            <span className="block font-ui text-sm font-bold text-[var(--gg-ink)]">Pomnóż nagrody ×1.5</span>
            <span className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[1.5px] text-[var(--gg-meta)]">
              {bonusCoins > 0 && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ggArt('coin')} alt="" aria-hidden draggable={false} className="w-5 flex-none" />
                  <GGNum className="text-[12px] text-[var(--gg-yellow)]">+{bonusCoins}</GGNum>
                </>
              )}
              {bonusCoins > 0 && bonusGems > 0 && <span aria-hidden>·</span>}
              {bonusGems > 0 && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ggArt('gem')} alt="" aria-hidden draggable={false} className="w-[18px] flex-none" />
                  <GGNum className="text-[12px] text-[var(--gg-cyan)]">+{bonusGems}</GGNum>
                </>
              )}
              <span>· obejrzyj reklamę</span>
            </span>
          </span>
        </span>
        <span className="flex-none -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-1 font-num text-[15px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
          ×1.5
        </span>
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
