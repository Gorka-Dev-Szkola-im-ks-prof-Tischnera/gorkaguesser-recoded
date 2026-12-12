'use client'

/**
 * A soft coloured rim around the viewport while a consumable boost is running.
 *
 * Why it is built the way it is: this element sits inside `AppDocks`, and a
 * `transform`, `filter`, `backdrop-filter`, `will-change`, `perspective`,
 * `contain` or `container-type` anywhere on it or its ancestors would make it
 * the containing block for every descendant `position: fixed` box — silently
 * re-anchoring the fixed GameDock, every GGModal, the versus map drawer and the
 * flight layer. So the glow is an inset `box-shadow` on a plain fixed box, and
 * the only animated property is `opacity`.
 *
 * It reads `AppStateProvider`, which already holds live boost state and expires
 * it with its own timer, so this costs zero requests.
 */

import { useAppStateOptional } from '@/features/app-state/AppStateProvider'

/** Rim colours. XP is the brand purple, coins the brand yellow. */
const XP_RGB = '123 47 242'
const COINS_RGB = '255 208 46'

export default function BoostEdgeGlow() {
  const app = useAppStateOptional()

  // Outside the (app) layout, or for a guest, there is nothing to glow about.
  if (!app) return null

  const xp = app.xpBoost.active
  const coins = app.coinsBoost.active
  if (!xp && !coins) return null

  /* Both running: blend the two rims rather than picking a winner, so a player
     holding an XP and a coins potion can see both are live. */
  const layers: string[] = []
  if (xp) {
    layers.push(`inset 0 0 40px 0 rgb(${XP_RGB} / 0.30)`)
    layers.push(`inset 0 0 110px 0 rgb(${XP_RGB} / 0.16)`)
  }
  if (coins) {
    layers.push(`inset 0 0 40px 0 rgb(${COINS_RGB} / 0.26)`)
    layers.push(`inset 0 0 110px 0 rgb(${COINS_RGB} / 0.14)`)
  }

  return (
    <div
      aria-hidden
      data-gg-boost-glow={xp && coins ? 'both' : xp ? 'xp' : 'coins'}
      className="pointer-events-none fixed inset-0"
      style={{
        boxShadow: layers.join(', '),
        animation: 'ggedgeglow 3.4s ease-in-out infinite',
      }}
    />
  )
}
