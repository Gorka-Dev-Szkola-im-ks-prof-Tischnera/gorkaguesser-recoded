'use client'

/* ─────────────────────────────────────────────────────────────────────────────
 * <AdSlot placement="…" hasContent={…} />
 *
 * The one way a page puts a display ad on screen. It wraps AdBanner (read the
 * policy at the top of that file) and adds the placement rules on top:
 *
 *   • Only the placements below exist. There is deliberately no placement for
 *     a round, a lobby, the map or the chat, so an ad cannot be mounted there
 *     by accident: a new screen needs a new entry here and a reason.
 *   • Env-gated: each placement reads its own NEXT_PUBLIC_ADSENSE_SLOT_* id
 *     (lib/adSlots.ts). Unset, it renders nothing, on the server or the client.
 *   • Non-personalised: AdBanner sets `requestNonPersonalizedAds = 1` before
 *     every request.
 *   • At most one per screen: the first AdSlot to mount claims the screen and
 *     any other one renders nothing until it unmounts. A layout that ends up
 *     with two placements (say, a game summary inside a profile) shows one.
 *   • Never in the server HTML: the claim happens after hydration, so a
 *     crawler sees the page content and no empty ad box.
 *   • No Auto ads: the root layout loads adsbygoogle.js only when some slot
 *     is configured, and AdSense Auto ads must stay off in the dashboard,
 *     or Google would place units these rules never see.
 * ───────────────────────────────────────────────────────────────────────────── */

import { useEffect, useState, useSyncExternalStore } from 'react'
import AdBanner, { type AdContentSurface } from './AdBanner'
import { adSlot, type AdSlotName } from '@/lib/adSlots'

export type AdPlacement = 'landing' | 'leaderboard' | 'shop' | 'gameSummary' | 'publicProfile'

const PLACEMENTS: Record<
  AdPlacement,
  { slot: AdSlotName; surface: AdContentSurface; format: 'auto' | 'horizontal' | 'rectangle' }
> = {
  /** The reading pages (/o-nas, /jak-grac, /tryby, /faq, /changelog): between two parts of the text. */
  landing: { slot: 'landing', surface: 'article', format: 'horizontal' },
  /** `/leaderboard`: between the podium and the rows. */
  leaderboard: { slot: 'leaderboard', surface: 'content-listing', format: 'horizontal' },
  /** `/shop`: after the rotation block, never inside the try-on preview. */
  shop: { slot: 'shop', surface: 'content-listing', format: 'horizontal' },
  /** End-of-game summary, under the reward tiles. Never during a round. */
  gameSummary: { slot: 'gameSummary', surface: 'game-summary', format: 'auto' },
  /** `/profile/<username>`, under the stats. */
  publicProfile: { slot: 'publicProfile', surface: 'profile-card', format: 'horizontal' },
}

/* ── One ad per screen ────────────────────────────────────────────────────
   A tiny external store holding the id of the slot that owns the screen.
   React runs every passive unmount before the next passive mount in a commit,
   so on a client navigation the old page's slot releases before the new
   page's slot claims. */
let owner: symbol | null = null
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}
function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
function claim(id: symbol) {
  if (owner !== null) return
  owner = id
  emit()
}
function release(id: symbol) {
  if (owner !== id) return
  owner = null
  emit()
}
const getOwner = () => owner
const getServerOwner = () => null

export interface AdSlotProps {
  placement: AdPlacement
  /**
   * Live: false while the content around the slot is missing (loading, empty
   * list, error). Required on purpose, see AdBanner's policy note.
   */
  hasContent: boolean
  className?: string
}

export default function AdSlot({ placement, hasContent, className }: AdSlotProps) {
  const [id] = useState(() => Symbol(placement))
  const current = useSyncExternalStore(subscribe, getOwner, getServerOwner)
  const config = PLACEMENTS[placement]
  const slot = adSlot(config.slot)
  /* Only a slot that could actually show something competes for the screen,
     so an unconfigured placement never blocks a configured one. */
  const wants = hasContent && slot !== null

  useEffect(() => {
    if (!wants) return
    if (current === null) claim(id)
  }, [wants, current, id])

  useEffect(() => () => release(id), [id])

  useEffect(() => {
    if (!wants) release(id)
  }, [wants, id])

  if (!wants || current !== id) return null

  return (
    <AdBanner
      slot={slot}
      format={config.format}
      surface={config.surface}
      hasContent={hasContent}
      label
      className={className}
    />
  )
}
