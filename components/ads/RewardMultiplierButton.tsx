'use client'

import { useRef, useState } from 'react'
import { rewardWords, sayReward } from '@/components/redesign/app/reward'
import { say } from '@/components/redesign/app/say'
import { flyFrom } from '@/features/pass/payIn'
import { post } from '@/features/pass/post'
import { adSlot } from '@/lib/adSlots'
import RewardedAdModal, { rewardedAdsAvailable } from './RewardedAdModal'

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
const DAILY_LIMIT = 3
const WORDS = { DAILY_LIMIT_REACHED: 'Osiągnięto dzienny limit (3/3).' }

/** After a game: watch an ad and get half of what it paid once more. The server counts the bonus by itself; the amounts here are what it will say. */
export default function RewardMultiplierButton({ baseCoins, baseGems, gameId, gameType, multiplierUsedToday, onMultiplied }: RewardMultiplierButtonProps) {
  const [open, setOpen] = useState(false)
  const [claimed, setClaimed] = useState(false)
  const button = useRef<HTMLButtonElement>(null)

  const bonus = rewardWords({ coins: Math.floor(baseCoins * 0.5), gems: Math.floor(baseGems * 0.5) })

  async function handleReward() {
    setOpen(false)
    const answer = await post<{ bonusCoins: number; bonusGems: number }>('/api/ads/multiplier', { gameId, gameType, baseCoins, baseGems }, WORDS)
    if (!answer.ok) {
      say(answer.error, { bad: true })
      return
    }
    const got = { coins: answer.data.bonusCoins, gems: answer.data.bonusGems }
    flyFrom(button.current, got)
    sayReward('Bonus dopisany', got)
    setClaimed(true)
    onMultiplied(got.coins, got.gems)
  }

  // No rewarded unit configured for this build (and not development): there
  // is no ad to watch, so there is no button promising one.
  if (claimed || !rewardedAdsAvailable(REWARDED_SLOT_ID)) return null

  if (multiplierUsedToday >= DAILY_LIMIT) {
    return <div className="rww wp5-mul"><div className="rw"><span className="gg-grow"><b>Limit mnożnika wyczerpany ({DAILY_LIMIT}/{DAILY_LIMIT})</b><small>Nowe jutro</small></span><span className="wp5-x15">×1,5</span></div></div>
  }

  return (
    <div className="rww wp5-mul">
      <button ref={button} type="button" className="rw" data-sfx="press" onClick={() => setOpen(true)}>
        <span aria-hidden className="ic ic-coin" />
        <span className="gg-grow"><b>Pomnóż nagrody ×1,5</b><small>{bonus ? `+${bonus} · obejrzyj reklamę` : 'Obejrzyj reklamę'}</small></span>
        <span aria-hidden className="wp5-x15">×1,5</span>
      </button>
      {open && <RewardedAdModal adSlotId={REWARDED_SLOT_ID} rewardLabel={bonus ? `×1,5 nagrody: +${bonus}` : '×1,5 nagrody'} onReward={handleReward} onClose={() => setOpen(false)} />}
    </div>
  )
}
