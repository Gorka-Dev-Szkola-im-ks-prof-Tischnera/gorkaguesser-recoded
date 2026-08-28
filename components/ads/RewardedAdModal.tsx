'use client'

import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import { GGMeta, GGNum } from '@/components/gg'

interface RewardedAdModalProps {
  /** Numeric AdSense slot, or null when the rewarded unit is unconfigured. */
  adSlotId: string | null
  rewardLabel: string
  onReward: () => void
  onClose: () => void
}

type AdsEntry = {
  google_ad_client?: string
  google_ad_slot?: string
  google_ad_format?: string
  onReward?: () => void
  [key: string]: unknown
}
type AdsArray = AdsEntry[] & { requestNonPersonalizedAds?: number }

export default function RewardedAdModal({ adSlotId, rewardLabel, onReward, onClose }: RewardedAdModalProps) {
  const insRef = useRef<HTMLElement | null>(null)
  const [adReady, setAdReady] = useState(false)
  const [watching, setWatching] = useState(false)
  const [rewarded, setRewarded] = useState(false)

  useEffect(() => {
    // Register rewarded ad unit — fires onReward callback when ad completes
    try {
      const w = window as typeof window & { adsbygoogle?: AdsArray }
      w.adsbygoogle = w.adsbygoogle ?? []
      w.adsbygoogle.push({
        google_ad_client: 'ca-pub-1822577494437935',
        google_ad_slot: adSlotId ?? undefined,
        google_ad_format: 'rewarded',
        onReward: () => {
          setRewarded(true)
          onReward()
        },
      })
      setAdReady(true)
    } catch {
      // AdSense unavailable — still allow reward in dev
      setAdReady(true)
    }
  }, [adSlotId, onReward])

  function handleWatch() {
    setWatching(true)
    try {
      const w = window as typeof window & { adsbygoogle?: AdsArray }
      if (insRef.current && w.adsbygoogle) {
        w.adsbygoogle.push(insRef.current as unknown as AdsEntry)
      }
    } catch {
      // dev fallback: reward immediately
      setRewarded(true)
      onReward()
    }
  }

  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center bg-[rgb(11_7_19_/_0.78)] p-5">
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.92 }}
        transition={{ duration: 0.18 }}
        role="dialog"
        aria-modal="true"
        aria-label={`Reklama — ${rewardLabel}`}
        className="w-full max-w-sm -rotate-[0.5deg] overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.55)]"
      >
        {/* Header */}
        <div className="gg-panel-head">
          <span className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ggArt('cd')} alt="" aria-hidden draggable={false} className="w-10 flex-none -rotate-6 select-none" />
            <span>
              <span className="block font-mono text-[9px] font-bold uppercase tracking-[2px] text-[#9587AE]">Reklama</span>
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

        {/* Ad unit — reserved slot so the dialog never jumps */}
        <div className="gg-graph flex items-center justify-center border-b-[3px] border-dashed border-[var(--gg-rule)] p-4">
          <ins
            ref={insRef as React.RefObject<HTMLModElement>}
            className="adsbygoogle"
            style={{ display: 'block', minHeight: 250, width: '100%' }}
            data-ad-client="ca-pub-1822577494437935"
            data-ad-slot={adSlotId ?? undefined}
            data-ad-format="rewarded"
          />
        </div>

        {/* Action */}
        <div className="flex flex-col items-center gap-2.5 p-4">
          {rewarded ? (
            <div className="flex w-full items-center justify-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] py-3 font-display text-sm uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggIcon('fun', 'checkmark')} alt="" aria-hidden draggable={false} className="w-7" />
              Nagroda odebrana!
            </div>
          ) : (
            <button
              type="button"
              onClick={handleWatch}
              disabled={!adReady || watching}
              className="gg-submit py-3 text-base"
            >
              {watching ? (
                <>
                  <span
                    aria-hidden
                    className="h-4 w-4 flex-none border-[3px] border-white/30 border-t-white"
                    style={{ animation: 'ggspin 0.9s linear infinite' }}
                  />
                  Ładowanie reklamy…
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
          <GGMeta className="text-center">Obejrzyj całą reklamę, aby odebrać nagrodę</GGMeta>
        </div>
      </motion.div>
    </div>
  )
}
