'use client'

/**
 * BoostBadge — die-cut proof that a bought boost is actually running.
 *
 * Before this, activating an XP or coin boost changed nothing a player could
 * see: the reward numbers were quietly bigger and that was the whole feedback
 * loop. This badge keeps the boost on screen while it lasts, with a live
 * countdown, so the purchase stays visible right up to the moment it expires.
 *
 * WHERE THE STATE COMES FROM
 * `useAppStateOptional()` — the (app) layout already seeds the provider with
 * `xpBoostActiveUntil` / `xpBoostMultiplier` / `coinsBoost*` straight out of the
 * query it was running anyway, and the provider flips `active` off by itself the
 * second the boost ends. So this component costs ZERO requests: no fetch on
 * mount, none on navigation, none on an interval.
 *
 * OUTSIDE THE PROVIDER (the public guest surfaces, /guest-game) there is no
 * boost to show and no session to ask about, so the badge renders nothing
 * rather than firing an authenticated request from a logged-out page. Anything
 * that genuinely needs the numbers without a provider above it should call
 * `GET /api/boost/status` instead.
 *
 * The badge is also render-nothing while no boost is live, so callers can mount
 * it unconditionally.
 */

import { useEffect, useState } from 'react'
import { ggArt, type GGArtKey } from '@/lib/ggAssets'
import { cn } from '@/lib/utils'
import { useAppStateOptional, type GGBoost } from '@/features/app-state/AppStateProvider'

export type BoostKind = 'xp' | 'coins'

const LOOK: Record<BoostKind, { art: GGArtKey; label: string; bg: string; ink: string }> = {
  xp: { art: 'boostPotion', label: 'BOOST XP', bg: 'var(--gg-purple)', ink: '#FFFFFF' },
  coins: { art: 'boostPotionCoins', label: 'BOOST MONET', bg: 'var(--gg-yellow)', ink: '#141118' },
}

/** `2` → `×2`, `1.5` → `×1,5` (Polish decimal comma). */
function formatMultiplier(value: number): string {
  return `×${Number.isInteger(value) ? String(value) : value.toFixed(1).replace('.', ',')}`
}

/** Coarse-to-fine countdown: `3 h 12 min` → `12 min 04 s` → `44 s`. */
function formatLeft(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h} h ${m} min`
  if (m > 0) return `${m} min ${String(s).padStart(2, '0')} s`
  return `${s} s`
}

/** Full sentence for screen readers — the visual badge is glyph-heavy. */
function spokenLabel(kind: BoostKind, multiplier: number, ms: number): string {
  const what = kind === 'xp' ? 'Boost XP' : 'Boost monet'
  return `${what} ${formatMultiplier(multiplier)} aktywny, zostało ${formatLeft(ms)}`
}

export interface BoostBadgeProps {
  /** Show only this boost. Omit to show every boost that is currently live. */
  only?: BoostKind
  /** Drop the countdown — for very tight chrome where only the fact fits. */
  compact?: boolean
  /** Extra classes on each badge. */
  className?: string
}

function Badge({
  kind,
  boost,
  now,
  compact,
  animate,
  className,
}: {
  kind: BoostKind
  boost: GGBoost
  now: number
  compact: boolean
  animate: boolean
  className?: string
}) {
  if (!boost.active || boost.endsAt === null) return null
  const left = boost.endsAt - now
  if (left <= 0) return null

  const look = LOOK[kind]

  return (
    <span
      role="status"
      aria-label={spokenLabel(kind, boost.multiplier, left)}
      className={cn(
        'inline-flex -rotate-2 items-center gap-1.5 border-2 border-[var(--gg-edge)] px-2 py-1',
        'shadow-[2px_2px_0_var(--gg-shadow)]',
        className,
      )}
      style={{ background: look.bg, color: look.ink }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={ggArt(look.art)}
        alt=""
        aria-hidden
        draggable={false}
        width={16}
        height={16}
        className="w-4 shrink-0 select-none"
        style={animate ? { animation: 'ggbob 2.4s ease-in-out infinite' } : undefined}
      />
      <span aria-hidden className="font-mono text-[9px] font-bold uppercase tracking-[1px]">
        {look.label}
      </span>
      <span aria-hidden className="font-num text-[12px] leading-none tabular-nums">
        {formatMultiplier(boost.multiplier)}
      </span>
      {!compact && (
        <>
          <span aria-hidden className="opacity-40">
            ·
          </span>
          <span aria-hidden className="font-num text-[12px] leading-none tabular-nums">
            {formatLeft(left)}
          </span>
        </>
      )}
    </span>
  )
}

export default function BoostBadge({ only, compact = false, className }: BoostBadgeProps) {
  const app = useAppStateOptional()

  // null until mounted: the server cannot know the viewer's clock, and rendering
  // a countdown it computed would mismatch on hydration. One tick later the
  // badge appears with the right number.
  const [now, setNow] = useState<number | null>(null)
  const [animate, setAnimate] = useState(true)

  const xpEndsAt = app?.xpBoost.endsAt ?? null
  const coinsEndsAt = app?.coinsBoost.endsAt ?? null

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    const sync = () => setAnimate(!mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  // One timer, and only while something is still counting down. Ticks once a
  // second inside the last hour, every half minute above it — the coarse
  // format cannot change faster than that anyway.
  useEffect(() => {
    const ends = [xpEndsAt, coinsEndsAt].filter((v): v is number => v !== null)
    // Nothing to count down. `now` is only read while a boost is live, so
    // leaving it stale is invisible — and clearing it here would be a
    // synchronous setState in an effect for no gain.
    if (ends.length === 0) return

    let timer: ReturnType<typeof setInterval> | null = null

    const tick = () => {
      const stamp = Date.now()
      setNow(stamp)
      const longest = Math.max(...ends) - stamp
      if (longest <= 0 && timer) {
        clearInterval(timer)
        timer = null
      }
    }

    tick()
    const soon = Math.max(...ends) - Date.now() <= 60 * 60 * 1000
    timer = setInterval(tick, soon ? 1000 : 30_000)
    return () => {
      if (timer) clearInterval(timer)
    }
  }, [xpEndsAt, coinsEndsAt])

  if (!app || now === null) return null

  const kinds: BoostKind[] = only ? [only] : ['xp', 'coins']

  return (
    <>
      {kinds.map((kind) => (
        <Badge
          key={kind}
          kind={kind}
          boost={kind === 'xp' ? app.xpBoost : app.coinsBoost}
          now={now}
          compact={compact}
          animate={animate}
          className={className}
        />
      ))}
    </>
  )
}
