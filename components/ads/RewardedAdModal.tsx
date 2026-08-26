'use client'

import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { X } from 'lucide-react'

interface RewardedAdModalProps {
  adSlotId: string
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
        google_ad_slot: adSlotId,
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
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.92 }}
        transition={{ duration: 0.18 }}
        className="w-full max-w-sm rounded-2xl bg-slate-900 border-2 border-[var(--gg-edge)] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Reklama</p>
            <p className="text-lg font-black text-amber-400 leading-tight">{rewardLabel}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-800 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Ad unit placeholder */}
        <div className="px-5 py-4 flex items-center justify-center">
          <ins
            ref={insRef as React.RefObject<HTMLModElement>}
            className="adsbygoogle"
            style={{ display: 'block', minHeight: 250, width: '100%' }}
            data-ad-client="ca-pub-1822577494437935"
            data-ad-slot={adSlotId}
            data-ad-format="rewarded"
          />
        </div>

        {/* Action */}
        <div className="px-5 pb-5">
          {rewarded ? (
            <div className="w-full py-3 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-sm font-bold text-center">
              ✓ Nagroda odebrana!
            </div>
          ) : (
            <button
              onClick={handleWatch}
              disabled={!adReady || watching}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2"
            >
              {watching ? (
                <>
                  <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Ładowanie reklamy…
                </>
              ) : (
                <>▶ Oglądaj reklamę</>
              )}
            </button>
          )}
          <p className="text-center text-xs text-slate-600 mt-2">
            Obejrzyj całą reklamę, aby odebrać nagrodę
          </p>
        </div>
      </motion.div>
    </div>
  )
}
