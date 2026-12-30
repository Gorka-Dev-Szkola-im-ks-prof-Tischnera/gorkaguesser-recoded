'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Over } from '@/components/redesign/app/Over'
import { Btn, Sheet } from '@/components/redesign/ui'

/*
 * The opt-in "watch an ad, get a reward" dialog behind the earn page tiers and
 * the end-of-game ×1.5 multiplier.
 *
 * The rule this file exists to keep: `onReward` fires ONLY when the ad network
 * reports the ad as fully watched (`adViewed`). The previous version paid out
 * from two catch blocks "for dev", which in production meant an ad blocker or
 * any AdSense error was a free reward, and its registration object was not a
 * call AdSense understands, so a real completion never arrived anyway.
 *
 * The request goes through Google's Ad Placement API (`adBreak` with
 * `type: 'reward'`), pushed through `adsbygoogle` the way Google documents it:
 *   beforeReward(showAdFn)  an ad is ready; we offer the button, the click
 *                           calls showAdFn() (it has to be a user gesture)
 *   adViewed()              watched to the end: the only place we reward
 *   adDismissed()           closed early: no reward
 *   adBreakDone(info)       always last; without beforeReward it means no ad
 *
 * Env-gated like every slot (lib/adSlots.ts): with no rewarded slot set the
 * dialog never asks the network. In development only, a clearly labelled
 * "symuluj" button stands in for the ad so the reward paths can be tested.
 */

const IS_DEV = process.env.NODE_ENV !== 'production'
/** How long to wait for an ad to become ready before saying there is none. */
const READY_TIMEOUT_MS = 8000

/** Whether this build can offer a rewarded ad at all: a configured slot, or development. */
export function rewardedAdsAvailable(adSlotId: string | null): boolean {
  return adSlotId !== null || IS_DEV
}

interface RewardedAdModalProps {
  /** Numeric AdSense slot, or null when the rewarded unit is unconfigured. */
  adSlotId: string | null
  rewardLabel: string
  onReward: () => void
  onClose: () => void
}

interface PlacementInfo {
  breakStatus?: string
}

interface AdBreakConfig {
  type: 'reward'
  name: string
  beforeAd?: () => void
  afterAd?: () => void
  beforeReward: (showAdFn: () => void) => void
  adDismissed: () => void
  adViewed: () => void
  adBreakDone: (info: PlacementInfo) => void
}

type AdsQueue = { push: (entry: AdBreakConfig) => void }

type Phase = 'requesting' | 'ready' | 'playing' | 'rewarded' | 'dismissed' | 'unavailable' | 'dev'

const SAYS: Record<Phase, string> = {
  requesting: 'Szukamy reklamy…',
  ready: 'Reklama gotowa.',
  playing: 'Reklama trwa. Obejrzyj ją do końca.',
  rewarded: 'Dzięki! Nagroda leci do Ciebie.',
  dismissed: 'Reklama przerwana, więc tym razem bez nagrody.',
  unavailable: 'Teraz nie mamy dla Ciebie reklamy. Spróbuj za chwilę (albo wyłącz bloker reklam).',
  dev: 'Tryb deweloperski: brak reklamy z nagrodą, możesz ją zasymulować.',
}

export default function RewardedAdModal({ adSlotId, rewardLabel, onReward, onClose }: RewardedAdModalProps) {
  const [phase, setPhase] = useState<Phase>(adSlotId ? 'requesting' : IS_DEV ? 'dev' : 'unavailable')
  const [attempt, setAttempt] = useState(0)
  const showAdRef = useRef<(() => void) | null>(null)
  // One reward per dialog, whatever the network calls twice.
  const paidRef = useRef(false)
  // The latest callback without re-running the request effect when a parent
  // re-renders with a fresh arrow function.
  const onRewardRef = useRef(onReward)
  useEffect(() => { onRewardRef.current = onReward }, [onReward])

  const pay = useCallback(() => {
    if (paidRef.current) return
    paidRef.current = true
    setPhase('rewarded')
    onRewardRef.current()
  }, [])

  // Ask the network for a rewarded ad. Runs again on "Spróbuj ponownie".
  useEffect(() => {
    if (!adSlotId) return
    let settled = false
    let cancelled = false
    showAdRef.current = null

    const giveUp = () => {
      if (cancelled || settled || paidRef.current) return
      settled = true
      setPhase(IS_DEV ? 'dev' : 'unavailable')
    }
    // A blocked loader leaves `adsbygoogle` a plain array that never answers.
    let timer = setTimeout(giveUp, READY_TIMEOUT_MS)

    try {
      const w = window as typeof window & { adsbygoogle?: unknown }
      const queue = (w.adsbygoogle ?? []) as AdsQueue
      w.adsbygoogle = queue
      queue.push({
        type: 'reward',
        name: 'gg-reward',
        beforeReward: (showAdFn) => {
          if (cancelled) return
          settled = true
          clearTimeout(timer)
          showAdRef.current = showAdFn
          setPhase('ready')
        },
        adDismissed: () => {
          if (!cancelled && !paidRef.current) setPhase('dismissed')
        },
        adViewed: () => {
          if (!cancelled) pay()
        },
        adBreakDone: (info) => {
          clearTimeout(timer)
          if (cancelled || paidRef.current) return
          if (info?.breakStatus === 'viewed') return
          if (info?.breakStatus === 'dismissed') { setPhase('dismissed'); return }
          // No ad was offered (frequency cap, no fill, not ready): say so.
          if (!showAdRef.current) giveUp()
        },
      })
    } catch {
      // A failed request is "no ad", never "free reward". Deferred a tick so
      // the state change lands outside the effect body.
      clearTimeout(timer)
      timer = setTimeout(giveUp, 0)
    }

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [adSlotId, attempt, pay])

  function handleWatch() {
    const show = showAdRef.current
    if (!show) return
    showAdRef.current = null
    setPhase('playing')
    try {
      show()
    } catch {
      setPhase(IS_DEV ? 'dev' : 'unavailable')
    }
  }

  function retry() {
    setPhase('requesting')
    setAttempt((n) => n + 1)
  }

  const busy = phase === 'requesting' || phase === 'playing'
  const action = () => {
    if (phase === 'rewarded') return <span className="codemsg ok">Nagroda odebrana!</span>
    if (phase === 'dev') return <Btn tone="y" onClick={pay}>Symuluj reklamę (dev)</Btn>
    if (phase === 'dismissed' || phase === 'unavailable') return adSlotId && <Btn tone="y" onClick={retry}>Spróbuj ponownie</Btn>
    return <Btn tone="y" off={busy} onClick={handleWatch}>{phase === 'playing' ? 'Reklama trwa…' : busy ? 'Ładowanie…' : 'Obejrzyj reklamę'}</Btn>
  }

  // Out of the page: whatever opens this may stand in something zoomed or cut out.
  return createPortal(
    <Over layer="ceremony" solid>
      <Sheet name="Reklama" note={rewardLabel} width={460} onClose={onClose} footer={<><small>Nagrodę dostajesz tylko za reklamę obejrzaną do końca.</small>{action()}</>}>
        <div className={`adplay wp5-adbox ${phase === 'dismissed' || phase === 'unavailable' ? 'wp5-noad' : ''}`} role="status">
          <b>{SAYS[phase]}</b>
          {busy && <span aria-hidden className="adbar"><i /></span>}
        </div>
      </Sheet>
    </Over>,
    document.body,
  )
}
