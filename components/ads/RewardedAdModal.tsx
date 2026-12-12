'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { useReducedMotion } from '@/lib/reducedMotion'
import { GGMeta, GGNum } from '@/components/gg'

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

export default function RewardedAdModal({ adSlotId, rewardLabel, onReward, onClose }: RewardedAdModalProps) {
  const reduced = useReducedMotion()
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

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center bg-[rgb(11_7_19_/_0.78)] p-5">
      <motion.div
        initial={reduced ? false : { opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={reduced ? undefined : { opacity: 0, scale: 0.92 }}
        transition={{ duration: reduced ? 0 : 0.18 }}
        role="dialog"
        aria-modal="true"
        aria-label={`Reklama: ${rewardLabel}`}
        className="w-full max-w-sm -rotate-[0.5deg] overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.55)]"
      >
        {/* Header */}
        <div className="gg-panel-head">
          <span className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ggArt('cd')} alt="" aria-hidden draggable={false} className="w-10 flex-none -rotate-6 select-none" />
            <span>
              <span className="block font-mono text-[11px] font-bold uppercase tracking-[2px] text-[#9587AE]">Reklama</span>
              <GGNum className="block text-lg text-[var(--gg-yellow)]">{rewardLabel}</GGNum>
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="cursor-pointer border-0 bg-transparent font-mono text-lg font-bold text-white transition-colors hover:text-[var(--gg-pink)]"
          >
            ×
          </button>
        </div>

        {/* Status area: reserved height, so the dialog never jumps */}
        <div
          className="gg-graph flex min-h-[180px] flex-col items-center justify-center gap-2 border-b-[3px] border-dashed border-[var(--gg-rule)] p-4 text-center"
          aria-live="polite"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={
              phase === 'rewarded' ? ggArt('blobCelebrate')
                : phase === 'unavailable' || phase === 'dismissed' ? ggArt('blobSad')
                  : ggArt('blobThinking')
            }
            alt=""
            aria-hidden
            draggable={false}
            className="w-[84px] select-none"
          />
          <p className="m-0 font-ui text-[13px] font-bold text-[var(--gg-ink)]">
            {phase === 'requesting' && 'Szukamy reklamy...'}
            {phase === 'ready' && 'Reklama gotowa.'}
            {phase === 'playing' && 'Reklama trwa. Obejrzyj ją do końca.'}
            {phase === 'rewarded' && 'Dzięki! Nagroda leci do Ciebie.'}
            {phase === 'dismissed' && 'Reklama przerwana, więc tym razem bez nagrody.'}
            {phase === 'unavailable' && 'Teraz nie mamy dla Ciebie reklamy. Spróbuj za chwilę (albo wyłącz bloker reklam).'}
            {phase === 'dev' && 'Tryb deweloperski: brak reklamy z nagrodą, możesz ją zasymulować.'}
          </p>
        </div>

        {/* Action */}
        <div className="flex flex-col items-center gap-2.5 p-4">
          {phase === 'rewarded' ? (
            <div className="flex w-full items-center justify-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] py-3 font-display text-sm uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggIcon('fun', 'checkmark')} alt="" aria-hidden draggable={false} className="w-7" />
              Nagroda odebrana!
            </div>
          ) : phase === 'dev' ? (
            <button type="button" onClick={pay} className="gg-submit py-3 text-base">
              Symuluj obejrzaną reklamę (dev)
            </button>
          ) : phase === 'dismissed' || phase === 'unavailable' ? (
            adSlotId ? (
              <button type="button" onClick={retry} className="gg-submit py-3 text-base">
                Spróbuj ponownie
              </button>
            ) : null
          ) : (
            <button type="button" onClick={handleWatch} disabled={phase !== 'ready'} className="gg-submit py-3 text-base">
              {busy ? (
                <>
                  <span
                    aria-hidden
                    className="h-4 w-4 flex-none border-[3px] border-white/30 border-t-white"
                    style={{ animation: 'ggspin 0.9s linear infinite' }}
                  />
                  {phase === 'playing' ? 'Reklama trwa...' : 'Ładowanie reklamy...'}
                </>
              ) : (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ggIcon('ui', 'play')} alt="" aria-hidden draggable={false} className="w-7" />
                  Oglądaj reklamę
                </>
              )}
            </button>
          )}
          <GGMeta className="text-center">Nagrodę dostajesz tylko za reklamę obejrzaną do końca</GGMeta>
        </div>
      </motion.div>
    </div>
  )
}
