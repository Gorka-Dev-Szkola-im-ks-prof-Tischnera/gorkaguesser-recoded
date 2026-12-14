'use client'

import { useEffect, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { ggIcon } from '@/lib/ggAssets'
import '@/components/site/site.css'

export type Consent = 'accepted' | 'rejected'
type GtagFn = (cmd: string, ...args: unknown[]) => void

/**
 * The storage key every consent writer shares: this banner, the panel on
 * /cookies and /privacy (components/CookiePreferences.tsx), and the boot
 * script in app/layout.tsx, which reads the literal 'gdpr_consent'. Listed in
 * lib/legalRegistry.ts; `npm run legal:check` keeps the three spellings honest.
 */
export const CONSENT_STORAGE_KEY = 'gdpr_consent'

/** The two answers, worded the same on the banner and the panel. */
export const CONSENT_LABELS: Readonly<Record<Consent, string>> = {
  rejected: 'Tylko niezbędne',
  accepted: 'Akceptuj',
}

function callGtag(cmd: string, ...args: unknown[]) {
  const w = window as typeof window & { gtag?: GtagFn; dataLayer?: unknown[] }
  if (typeof w.gtag === 'function') {
    w.gtag(cmd, ...args)
  } else {
    // dataLayer was initialised by the inline script in layout.tsx: push the
    // command directly if gtag() isn't available yet.
    w.dataLayer = w.dataLayer ?? []
    w.dataLayer.push([cmd, ...args])
  }
}

/**
 * "Akceptuj": Google may store its ad cookies (frequency capping, fraud
 * checks, measurement). That is the whole of what the banner asks for, so
 * that is the whole of what this grants:
 *  - `ad_personalization` stays denied: every ad on the site is requested as
 *    non-personalised (components/ads/AdBanner.tsx).
 *  - `analytics_storage` stays denied: the site runs no analytics tag, and the
 *    banner never asked about analytics.
 */
export function grantConsent() {
  callGtag('consent', 'update', {
    ad_storage: 'granted',
    ad_user_data: 'granted',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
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

/** Ask AdSense for non-personalised ads. Set on every path: the site never shows any other kind. */
export function applyNpa() {
  type AdsArray = { requestNonPersonalizedAds?: number } & unknown[]
  const w = window as typeof window & { adsbygoogle?: AdsArray }
  w.adsbygoogle = w.adsbygoogle ?? ([] as unknown as AdsArray)
  w.adsbygoogle.requestNonPersonalizedAds = 1
}

/* ── The stored choice, as an external store ──────────────────────────────
   Read with useSyncExternalStore rather than an effect that copies it into
   state: localStorage IS the store, the server snapshot ("unknown") keeps the
   banner out of the server HTML, and a choice made in another tab (the
   `storage` event) or on the /cookies panel (CHANGE_EVENT) closes this banner
   and updates every panel on the page.

   `memoryChoice` covers private mode and blocked storage: the write throws,
   but the visitor has still answered, so this tab must not ask again. */
const CHANGE_EVENT = 'gg-consent-change'
let memoryChoice: Consent | null = null

export function readConsent(): Consent | null {
  if (memoryChoice) return memoryChoice
  try {
    const v = localStorage.getItem(CONSENT_STORAGE_KEY)
    return v === 'accepted' || v === 'rejected' ? v : null
  } catch {
    /* storage blocked: treat as a first visit and ask */
    return null
  }
}

export function subscribeConsent(onChange: () => void): () => void {
  window.addEventListener('storage', onChange)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

/**
 * Record a choice from the banner or the panel, tell every reader, then tell
 * Google.
 *
 * The order is load-bearing: consent is stored and the UI updates before any
 * third-party call runs, and those calls sit inside a `try`. A failure to
 * reconfigure an ad script must never trap the visitor behind a banner they
 * have already answered, or leave the panel looking like it ignored a click.
 */
export function decideConsent(consent: Consent) {
  memoryChoice = consent
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, consent)
  } catch {
    /* private mode or storage disabled: memoryChoice still holds it */
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
  try {
    if (consent === 'accepted') grantConsent()
    else denyConsent()
    applyNpa()
  } catch {
    /* gtag or adsbygoogle not co-operating; the choice is already recorded */
  }
}

/** `undefined` on the server and during hydration: render nothing yet. */
const serverSnapshot = (): Consent | null | undefined => undefined

/** The stored choice: `undefined` before hydration, `null` when undecided. */
export function useConsent(): Consent | null | undefined {
  return useSyncExternalStore<Consent | null | undefined>(subscribeConsent, readConsent, serverSnapshot)
}

export default function CookieConsent() {
  const stored = useConsent()

  // A returning visitor, whatever they chose: re-apply the NPA flag in case
  // adsbygoogle was re-initialised (ads here are never personalised). A side
  // effect on a third-party object, not state, so an effect is the right place.
  useEffect(() => {
    if (stored) applyNpa()
  }, [stored])

  if (stored !== null) return null

  /* z-[130] (in .gg-cookie) sits above every game layer (full-screen game
     screens are z-100, the guest game's sign-up bar is z-120), or a visitor
     who lands straight on /guest-game could neither see nor answer it. It
     stays under modals (z-250), which are things the player opened on
     purpose. */
  return (
    <section className="gg-cookie -rotate-[0.6deg]" aria-labelledby="gg-cookie-title">
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ggIcon('fun', 'cake')}
          alt=""
          aria-hidden
          draggable={false}
          width={44}
          height={44}
          className="w-11 flex-none -rotate-6"
        />
        <div className="min-w-0">
          <h2
            id="gg-cookie-title"
            className="m-0 font-display text-[20px] uppercase leading-tight tracking-[1px] text-[var(--gg-ink)]"
          >
            Ciasteczka?
          </h2>
          <p className="m-0 mt-1 font-ui text-[14px] leading-snug text-[var(--gg-muted)]">
            Niezbędne pliki utrzymują Twoje logowanie. Za zgodą Google AdSense zapisze też swoje, do
            liczenia i limitu reklam. Reklamy są zawsze niespersonalizowane.{' '}
            <Link
              href="/cookies"
              className="font-bold text-[var(--gg-link)] underline decoration-dashed underline-offset-2"
            >
              Szczegóły
            </Link>
          </p>
        </div>
      </div>

      <div className="mt-3.5 flex gap-2.5">
        <button type="button" onClick={() => decideConsent('rejected')} className="gg-cookie-btn gg-cookie-btn--quiet">
          {CONSENT_LABELS.rejected}
        </button>
        <button type="button" onClick={() => decideConsent('accepted')} className="gg-cookie-btn gg-cookie-btn--accept">
          {CONSENT_LABELS.accepted}
        </button>
      </div>
    </section>
  )
}
