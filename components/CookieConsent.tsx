'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'

type Consent = 'accepted' | 'rejected'
type GtagFn = (cmd: string, ...args: unknown[]) => void

function callGtag(cmd: string, ...args: unknown[]) {
  const w = window as typeof window & { gtag?: GtagFn; dataLayer?: unknown[] }
  if (typeof w.gtag === 'function') {
    w.gtag(cmd, ...args)
  } else {
    // dataLayer was initialised by the inline script in layout.tsx —
    // push the command directly if gtag() isn't available yet
    w.dataLayer = w.dataLayer ?? []
    w.dataLayer.push([cmd, ...args])
  }
}

export function grantConsent() {
  callGtag('consent', 'update', {
    ad_storage: 'granted',
    ad_user_data: 'granted',
    ad_personalization: 'granted',
    analytics_storage: 'granted',
  })
}

export function denyConsent() {
  callGtag('consent', 'update', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
  })
}

export function applyNpa() {
  type AdsArray = { requestNonPersonalizedAds?: number } & unknown[]
  const w = window as typeof window & { adsbygoogle?: AdsArray }
  w.adsbygoogle = w.adsbygoogle ?? ([] as unknown as AdsArray)
  w.adsbygoogle.requestNonPersonalizedAds = 1
}

export function removeNpa() {
  type AdsArray = { requestNonPersonalizedAds?: number } & unknown[]
  const w = window as typeof window & { adsbygoogle?: AdsArray }
  if (w.adsbygoogle) delete w.adsbygoogle.requestNonPersonalizedAds
}

export default function CookieConsent() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const stored = localStorage.getItem('gdpr_consent') as Consent | null
    if (!stored) {
      setVisible(true)
    } else if (stored === 'rejected') {
      // Returning visitor who previously rejected — re-apply NPA in case
      // adsbygoogle was re-initialised (e.g. SPA navigation)
      applyNpa()
    }
  }, [])

  function accept() {
    localStorage.setItem('gdpr_consent', 'accepted')
    grantConsent()
    removeNpa()
    setVisible(false)
  }

  function reject() {
    localStorage.setItem('gdpr_consent', 'rejected')
    denyConsent()
    applyNpa()
    setVisible(false)
  }

  if (!visible) return null

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[60] border-t border-slate-700/60 bg-slate-900/98 backdrop-blur-md shadow-2xl">
      <div className="max-w-5xl mx-auto px-4 py-5 flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <span className="text-lg shrink-0 mt-0.5">🍪</span>
          <div className="space-y-1 min-w-0">
            <p className="text-sm font-semibold text-slate-100">Ta strona używa plików cookie</p>
            <p className="text-xs text-slate-400 leading-relaxed">
              Korzystamy z <strong className="text-slate-300">niezbędnych</strong> plików cookie (sesja logowania)
              oraz opcjonalnych plików cookie <strong className="text-slate-300">Google AdSense</strong> do
              wyświetlania reklam. Odrzucenie spowoduje wyświetlanie wyłącznie reklam niespersonalizowanych.{' '}
              <Link
                href="/privacy#cookies"
                className="text-indigo-400 hover:text-indigo-300 underline underline-offset-2 transition-colors"
              >
                Polityka prywatności
              </Link>
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 sm:justify-end sm:items-center">
          <p className="text-[11px] text-slate-600 sm:mr-auto">
            Możesz zmienić decyzję w{' '}
            <Link href="/privacy#cookies" className="text-slate-500 hover:text-slate-400 underline underline-offset-2 transition-colors">
              polityce prywatności
            </Link>
            .
          </p>
          <button
            onClick={reject}
            className="px-4 py-2 text-sm font-medium text-slate-400 hover:text-slate-200 border border-slate-600 hover:border-slate-500 rounded-lg transition-colors"
          >
            Tylko niezbędne
          </button>
          <button
            onClick={accept}
            className="px-5 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 rounded-lg transition-colors"
          >
            Zaakceptuj wszystkie
          </button>
        </div>
      </div>
    </div>
  )
}
