'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'

type Consent = 'accepted' | 'rejected'

function applyNpa() {
  type AdsArray = { requestNonPersonalizedAds?: number } & unknown[]
  const w = window as typeof window & { adsbygoogle?: AdsArray }
  w.adsbygoogle = w.adsbygoogle ?? ([] as unknown as AdsArray)
  w.adsbygoogle.requestNonPersonalizedAds = 1
}

export default function CookieConsent() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const stored = localStorage.getItem('gdpr_consent') as Consent | null
    if (!stored) {
      setVisible(true)
    } else if (stored === 'rejected') {
      applyNpa()
    }
  }, [])

  function accept() {
    localStorage.setItem('gdpr_consent', 'accepted')
    setVisible(false)
  }

  function reject() {
    localStorage.setItem('gdpr_consent', 'rejected')
    applyNpa()
    setVisible(false)
  }

  if (!visible) return null

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-slate-700 bg-slate-900/95 backdrop-blur-sm p-4">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <p className="text-sm text-slate-300 flex-1">
          Ta strona używa plików cookie Google AdSense do wyświetlania reklam.{' '}
          <Link href="/privacy" className="text-indigo-400 hover:text-indigo-300 underline underline-offset-2">
            Polityka prywatności
          </Link>
        </p>
        <div className="flex gap-2 shrink-0">
          <button
            onClick={reject}
            className="px-4 py-2 text-sm font-medium text-slate-400 hover:text-slate-200 border border-slate-700 rounded-lg transition-colors"
          >
            Odrzuć
          </button>
          <button
            onClick={accept}
            className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors"
          >
            Zaakceptuj
          </button>
        </div>
      </div>
    </div>
  )
}
