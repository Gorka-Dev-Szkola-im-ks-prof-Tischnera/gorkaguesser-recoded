'use client'

/* ─────────────────────────────────────────────────────────────────────────────
 * ADSENSE POLICY GUARD: read this before you change anything in this file.
 *
 * Google reviewed this site and flagged it twice:
 *   • "Google-served ads on screens without publisher-content"
 *   • "Low value content"
 *
 * Ads must NOT be served on a screen that has no content of its own, is still
 * loading, shows an empty list, is under construction, or exists only for
 * alerts, navigation or another behavioural purpose (menus, confirmations,
 * splash/loading screens, interstitials).
 *
 * This component enforces that at the component level and FAILS CLOSED. A call
 * site has to opt in explicitly:
 *
 *     <AdBanner
 *       slot="HOME_LEADERBOARD_SLOT"
 *       surface="home-dashboard"     // which publisher content it sits inside
 *       hasContent={Boolean(user)}   // live: false while that content is absent
 *     />
 *
 *   surface     : names the content surface. Leave it out and the component
 *                 renders NOTHING. That is deliberate, not a bug.
 *   hasContent  : must be a live expression, false whenever the surrounding
 *                 content is not on screen yet: loading, empty result list,
 *                 error state, skeletons.
 *
 * There is also no placeholder chrome: when the slot does not fill, nothing is
 * rendered: no frame, no "Reklama" label, no reserved box. An empty labelled
 * ad frame is itself a screen region without publisher content, so do not wrap
 * this component in GGAdFrame. Height is reserved only once AdSense reports the
 * unit as `filled`, which is also the only moment the layout may shift.
 *
 * Do not add defaults for `surface` / `hasContent`, and do not add ad units to
 * new screens without checking them against the policy above. The places ads
 * may appear are also promised on /privacy and /cookies (AD_PLACES in
 * lib/legalRegistry.ts, checked against AdPlacement by `npm run legal:check`).
 *
 * A filled unit always carries the "Reklama" tape (`label` defaults to true):
 * the legal pages promise that every ad is marked as one.
 * ───────────────────────────────────────────────────────────────────────────── */

import { useEffect, useRef, useState } from 'react'
import { AD_CLIENT, isRealAdSlot } from '@/lib/adSlots'

/**
 * The content surfaces cleared to carry an ad unit. Add a new entry only for a
 * screen that carries real publisher content around the slot.
 */
export type AdContentSurface =
  /** Signed-in /home: player stats, mode cover cards, quick links. */
  | 'home-dashboard'
  /**
   * A live versus lobby: room settings plus the player roster.
   *
   * Declared but deliberately UNUSED. A lobby is a waiting screen, which is the
   * category Google flagged; it is kept here only so nobody re-adds it thinking
   * it was an oversight.
   */
  | 'lobby-roster'
  /** A populated listing of publisher content (never the empty state). */
  | 'content-listing'
  /** A populated public player card: stats, cosmetics, history. */
  | 'profile-card'
  /** The end-of-game summary: per-round score breakdown and rewards. */
  | 'game-summary'
  /** Long-form editorial: the changelog, the learn-map area descriptions. */
  | 'article'

interface AdBannerBaseProps {
  /** Numeric AdSense slot ID, or null when that placement is unconfigured. */
  slot: string | null
  format?: 'auto' | 'horizontal' | 'rectangle'
  className?: string
  responsive?: boolean
  /**
   * The "Reklama" tape above the unit. On by default and kept on: /privacy and
   * /cookies promise every ad is labelled. It appears only once AdSense
   * reports the unit as filled, so an empty slot never shows a labelled box.
   */
  label?: boolean
}

/** Either both halves of the contract, or neither, in which case: no ad. */
type AdBannerSurfaceProps =
  | { surface: AdContentSurface; hasContent: boolean }
  | { surface?: never; hasContent?: never }

export type AdBannerProps = AdBannerBaseProps & AdBannerSurfaceProps

type AdsArray = unknown[] & { requestNonPersonalizedAds?: number }

/** Height held open once, and only once, a real ad occupies the slot. */
const FILLED_MIN_HEIGHT: Record<NonNullable<AdBannerProps['format']>, number> = {
  auto: 90,
  horizontal: 90,
  rectangle: 250,
}

export default function AdBanner({
  slot,
  format = 'auto',
  className = '',
  responsive = true,
  label = true,
  surface,
  hasContent,
}: AdBannerProps) {
  const insRef = useRef<HTMLModElement | null>(null)
  const pushedRef = useRef(false)
  const [status, setStatus] = useState<'pending' | 'filled' | 'unfilled'>('pending')

  /* The only way an ad unit is ever allowed on screen.
     `isRealAdSlot` is part of the gate because a placeholder slot string (which
     is what every call site used to pass) produces a malformed ad request that
     can never fill: better to render nothing than to ship a dead <ins>. */
  const permitted = surface !== undefined && hasContent === true && isRealAdSlot(slot)

  useEffect(() => {
    if (!permitted || pushedRef.current) return
    pushedRef.current = true
    try {
      const w = window as typeof window & { adsbygoogle?: AdsArray }
      w.adsbygoogle = w.adsbygoogle ?? []
      /* Non-personalised, always (approved decision: no personalised ads on
         this site). The boot script in app/layout.tsx and the consent store
         (components/CookieConsent.tsx, applyNpa) set the flag too; it is set
         again right before the request so that, whatever ran before, the
         request that leaves here carries npa=1. */
      w.adsbygoogle.requestNonPersonalizedAds = 1
      w.adsbygoogle.push({})
    } catch {
      // AdSense not loaded (dev / ad blocker): nothing renders, by design.
    }
  }, [permitted])

  /* AdSense stamps `data-ad-status="filled" | "unfilled"` on the <ins> once it
     has decided. Unfilled means no ad was served, so the slot leaves the layout
     entirely instead of parking an empty box on the page. */
  useEffect(() => {
    if (!permitted) return
    const el = insRef.current
    if (!el) return

    const read = () => {
      const s = el.getAttribute('data-ad-status')
      if (s === 'filled' || s === 'unfilled') setStatus(s)
    }
    read()

    const observer = new MutationObserver(read)
    observer.observe(el, { attributes: true, attributeFilter: ['data-ad-status'] })
    return () => observer.disconnect()
  }, [permitted])

  /* Loud in development, silent in production: a call site that forgot the
     contract gets an explanation instead of a mysteriously missing banner. */
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return
    if (surface === undefined) {
      console.warn(
        `[AdBanner] slot "${slot}" renders nothing: no content surface declared. ` +
          'Pass surface="…" and hasContent={…} only if the screen around the slot ' +
          'shows real publisher content (AdSense policy, see AdBanner.tsx).',
      )
    } else if (!isRealAdSlot(slot)) {
      console.warn(
        `[AdBanner] slot "${slot}" renders nothing: not a configured AdSense slot ID. ` +
          'Set the matching NEXT_PUBLIC_ADSENSE_SLOT_* env var (see lib/adSlots.ts).',
      )
    }
  }, [slot, surface])

  // No declared content surface, or the content is not on screen right now.
  // Nothing is rendered on the server either: no frame, no reserved box, no
  // label, so a crawler never sees an ad slot standing on an empty screen.
  if (!permitted) return null

  return (
    <div
      className={className}
      data-ad-surface={surface}
      style={{
        display: status === 'unfilled' ? 'none' : 'block',
        minHeight: status === 'filled' ? FILLED_MIN_HEIGHT[format] : 0,
      }}
    >
      {label && status === 'filled' && (
        <span className="mb-1.5 inline-block -rotate-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[2px] text-[#141118]">
          Reklama
        </span>
      )}
      <ins
        ref={insRef}
        className="adsbygoogle"
        style={{ display: 'block', width: '100%' }}
        data-ad-client={AD_CLIENT}
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive={responsive ? 'true' : 'false'}
      />
    </div>
  )
}
