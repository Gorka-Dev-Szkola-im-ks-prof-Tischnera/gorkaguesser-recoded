'use client'

import { ggArt, type GGArtKey } from '@/lib/ggAssets'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'

/* eslint-disable @next/next/no-img-element -- flat design art from /public at a
   fixed size; the optimiser adds a request per glyph for no benefit. */

/**
 * The daily streak, in the chrome.
 *
 * Until this existed the number appeared in exactly one place in the entire app
 * — the flame chip on the daily chest card, which is only reachable from
 * /level-rewards. A streak nobody can see is not a habit loop.
 *
 * The value comes from `AppStateProvider`, which the (app) layout now seeds
 * through `displayStreak()`, so a run that lapsed reads 0 here rather than
 * showing the stale column value.
 */

/** The flame gets hotter the longer the run — same tiers as the chest card. */
function streakArt(streak: number): GGArtKey {
  if (streak >= 30) return 'streakFlameBlue'
  if (streak >= 7) return 'streakFlameBig'
  return 'streakFlameSmall'
}

export default function StreakPill({ className = '' }: { className?: string }) {
  const app = useAppStateOptional()

  // Nothing to celebrate at zero, and nothing to show a guest.
  if (!app?.isAuthenticated || app.streak <= 0) return null

  return (
    <span
      title={`Seria ${app.streak} dni`}
      className={`items-center gap-1 border-2 border-[var(--gg-edge)] bg-[var(--gg-orange)] px-2 py-1 shadow-[2px_2px_0_rgb(0_0_0_/_0.5)] ${className}`}
    >
      <img
        src={ggArt(streakArt(app.streak))}
        alt=""
        aria-hidden
        draggable={false}
        style={{ width: 14, height: 'auto' }}
      />
      <span className="font-num text-[13px] leading-none text-[#141118]">{app.streak}</span>
    </span>
  )
}
