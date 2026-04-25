'use client'

import { useEffect, useState } from 'react'

interface AdBannerProps {
  slot: string
  format?: 'auto' | 'horizontal' | 'rectangle'
  className?: string
  responsive?: boolean
}

type AdsArray = unknown[] & { requestNonPersonalizedAds?: number }

export default function AdBanner({ slot, format = 'auto', className = '', responsive = true }: AdBannerProps) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return
    try {
      const w = window as typeof window & { adsbygoogle?: AdsArray }
      w.adsbygoogle = w.adsbygoogle ?? []
      w.adsbygoogle.push({})
    } catch {
      // AdSense not loaded (dev/ad blocker)
    }
  }, [mounted])

  if (!mounted) {
    return <div className={`min-h-[90px] ${className}`} />
  }

  return (
    <div className={`min-h-[90px] ${className}`}>
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client="ca-pub-1822577494437935"
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive={responsive ? 'true' : 'false'}
      />
    </div>
  )
}
