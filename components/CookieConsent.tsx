'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { ggIcon } from '@/lib/ggAssets'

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

/**
 * Drop the non-personalised-ads flag.
 *
 * `delete` on the live `adsbygoogle` object is not safe: the AdSense script owns
 * it, and deleting a non-configurable property throws in strict mode — which is
 * every module here. That throw used to abort the accept handler before it could
 * dismiss the banner. Swallow it: failing to clear a flag on a third-party
 * object is not a reason to break the caller.
 */
export function removeNpa() {
  type AdsArray = { requestNonPersonalizedAds?: number } & unknown[]
  const w = window as typeof window & { adsbygoogle?: AdsArray }
  try {
    if (w.adsbygoogle) delete w.adsbygoogle.requestNonPersonalizedAds
  } catch {
    /* non-configurable property on the live ads object */
  }
}

export default function CookieConsent() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    let stored: Consent | null = null
    try {
      stored = localStorage.getItem('gdpr_consent') as Consent | null
    } catch {
      /* storage blocked — treat as a first visit and ask again */
    }
    if (!stored) {
      setVisible(true)
    } else if (stored === 'rejected') {
      // Returning visitor who previously rejected — re-apply NPA in case
      // adsbygoogle was re-initialised (e.g. SPA navigation)
      applyNpa()
    }
  }, [])

  /**
   * Record the choice, then dismiss, then tell Google.
   *
   * The order is load-bearing. `removeNpa()` deletes a property from the live
   * `window.adsbygoogle` object, which the AdSense script owns — and module code
   * is strict mode, so `delete` on a non-configurable property throws. When that
   * happened the banner never dismissed, because `setVisible(false)` sat after
   * the throw. "Tylko niezbędne" worked the whole time purely because
   * `applyNpa()` is a plain assignment and cannot throw.
   *
   * So: the banner closes first and the ad-side effects run last, inside a
   * `try`. Consent is stored either way, which is the part that actually
   * matters — a failure to reconfigure a third-party script must never trap the
   * player behind a banner they have already answered.
   */
  function decide(consent: Consent) {
    try {
      localStorage.setItem('gdpr_consent', consent)
    } catch {
      /* private mode / storage disabled — the session still gets its choice */
    }
    setVisible(false)
    try {
      if (consent === 'accepted') {
        grantConsent()
        removeNpa()
      } else {
        denyConsent()
        applyNpa()
      }
    } catch {
      /* gtag or adsbygoogle not co-operating; the banner is already closed */
    }
  }

  if (!visible) return null

  /* Taped across the foot of the wall: hard ink edge, flat ink fill, no blur.
     `--gg-deep` is dark in both colour schemes, so the light type on it is
     stated literally the same way the footer states it. */
  return (
    <div className="fixed inset-x-0 bottom-0 z-[60] border-t-4 border-[var(--gg-edge)] bg-[var(--gg-deep)]">
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-5">
        <div className="flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ggIcon('fun', 'cake')}
            alt=""
            aria-hidden
            draggable={false}
            className="w-9 flex-none -rotate-6"
          />
          <div className="min-w-0">
            <p className="m-0 font-ui text-sm font-bold text-white">Ta strona używa plików cookie</p>
            <p className="m-0 mt-1 font-ui text-xs leading-relaxed text-[#B7A8C9]">
              Korzystamy z <strong className="text-white">niezbędnych</strong> plików cookie (sesja logowania)
              oraz opcjonalnych plików cookie <strong className="text-white">Google AdSense</strong> do
              wyświetlania reklam. Odrzucenie spowoduje wyświetlanie wyłącznie reklam niespersonalizowanych.{' '}
              <Link
                href="/privacy#cookies"
                className="font-bold text-[var(--gg-yellow)] underline decoration-wavy underline-offset-2"
              >
                Polityka prywatności
              </Link>
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-end">
          <p className="m-0 font-mono text-[10px] uppercase tracking-[1px] text-[#9587AE] sm:mr-auto">
            Możesz zmienić decyzję w{' '}
            <Link href="/privacy#cookies" className="text-[#C2B2D8] underline decoration-dashed underline-offset-2">
              polityce prywatności
            </Link>
            .
          </p>
          <button
            onClick={() => decide('rejected')}
            className="cursor-pointer border-2 border-dashed border-[var(--gg-sketch)] bg-transparent px-4 py-2 font-ui text-[13px] font-bold uppercase tracking-[0.5px] text-[#C2B2D8] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Tylko niezbędne
          </button>
          <button
            onClick={() => decide('accepted')}
            className="-rotate-1 cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-5 py-2 font-display text-sm uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5"
            style={{ textShadow: '2px 2px 0 var(--gg-pink-deep)' }}
          >
            Zaakceptuj wszystkie
          </button>
        </div>
      </div>
    </div>
  )
}
