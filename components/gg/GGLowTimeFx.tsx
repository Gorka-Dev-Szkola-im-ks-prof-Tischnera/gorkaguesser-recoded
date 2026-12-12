'use client'

import './ggGameFx.css'

import { useLowTimeFx } from '@/components/settings/lowTimeFx'
import { useReducedMotion } from '@/lib/reducedMotion'
import { cn } from '@/lib/utils'

/**
 * "Czas ucieka": what a round does when its clock runs low.
 *
 *   - a red vignette that closes in as the seconds run out,
 *   - a gentle shake of the panorama and HUD that grows toward zero,
 *   - a heartbeat pulse in the vignette for the last 3 seconds,
 *   - one polite screen-reader announcement when the window opens.
 *
 * The window opens at min(10 s, a third of the round), so a 15 s round gets
 * 5 s of it rather than two thirds of the round in red.
 *
 * Gated by "Efekt kończącego się czasu" in Ustawienia (`useLowTimeFx()`):
 * with it off nothing here renders and nothing shakes. Under reduced motion
 * (the OS setting or "mniej ruchu") it is fully still: no shake, no pulse, no
 * growth, just a static red edge. The CSS says the same on its own, so the
 * page is still before hydration too.
 *
 * ── Wiring ──────────────────────────────────────────────────────────────────
 *   const lowTime = useLowTime({ timeLeft, roundSeconds, running })
 *   <div className="relative ..." {...lowTimeStageProps(lowTime)}>   // shakes
 *     <Panorama />
 *     <GGLowTimeFx state={lowTime} />                                // vignette
 *     <Hud />
 *   </div>
 *   <MapSheet />    // position: fixed, so NOT inside the shaking wrapper
 *
 * The shake is the CSS `translate` property on that inner wrapper. A
 * translated element is the containing block for every `position: fixed`
 * descendant, so the wrapper must not hold any fixed UI (the map sheet, a
 * modal, a toast). Put those beside it.
 */

export interface LowTimeState {
  /** The setting is on and the round has a clock. */
  enabled: boolean
  /** Inside the low-time window right now. */
  active: boolean
  /** Shake strength: 0 (none) to 4. Always 0 under reduced motion. */
  shake: 0 | 1 | 2 | 3 | 4
  /** Vignette strength, 0.35 to 1. Fixed under reduced motion. */
  intensity: number
  /** The last 3 seconds. */
  heartbeat: boolean
  /** Seconds at which the window opens. */
  threshold: number
  reduced: boolean
}

/** min(10 s, one third of the round), in whole seconds, at least 1. */
export function lowTimeThreshold(roundSeconds: number): number {
  if (!(roundSeconds > 0)) return 0
  return Math.max(1, Math.min(10, Math.floor(roundSeconds / 3)))
}

const OFF: LowTimeState = {
  enabled: false,
  active: false,
  shake: 0,
  intensity: 0,
  heartbeat: false,
  threshold: 0,
  reduced: false,
}

/**
 * The low-time state for a round.
 *
 * `timeLeft` is the whole seconds the clock shows (null when the round has
 * no clock), `roundSeconds` the round's full length and `running` whether the
 * clock is ticking right now (false while the curtain or the countdown is up,
 * and once the round has been answered).
 */
export function useLowTime({
  timeLeft,
  roundSeconds,
  running,
}: {
  timeLeft: number | null
  roundSeconds: number
  running: boolean
}): LowTimeState {
  const on = useLowTimeFx()
  const reduced = useReducedMotion()
  const threshold = lowTimeThreshold(roundSeconds)
  if (!on || threshold <= 0 || timeLeft === null) return { ...OFF, reduced }

  const active = running && timeLeft <= threshold
  if (!active) return { ...OFF, enabled: true, threshold, reduced }

  // 0 when the window opens, 1 at zero.
  const progress = Math.min(1, Math.max(0, 1 - timeLeft / threshold))
  const shake = reduced ? 0 : progress < 0.25 ? 1 : progress < 0.5 ? 2 : progress < 0.75 ? 3 : 4
  return {
    enabled: true,
    active: true,
    shake: shake as LowTimeState['shake'],
    intensity: reduced ? 0.5 : 0.35 + 0.65 * progress,
    heartbeat: !reduced && timeLeft <= 3,
    threshold,
    reduced,
  }
}

/**
 * Spread onto the inner panorama + HUD wrapper. Adds the `gg-lt-stage` class
 * hook through a data attribute, so the wrapper keeps its own className.
 */
export function lowTimeStageProps(state: LowTimeState): { 'data-gg-shake'?: string } {
  return state.shake > 0 ? { 'data-gg-shake': String(state.shake) } : {}
}

function secondsPhrase(n: number): string {
  const lastTwo = n % 100
  const last = n % 10
  if (n === 1) return 'Została 1 sekunda'
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `Zostały ${n} sekundy`
  return `Zostało ${n} sekund`
}

export interface GGLowTimeFxProps {
  state: LowTimeState
  className?: string
}

/**
 * The vignette and the live region. Absolutely positioned and click-through;
 * place it between the panorama and the HUD inside the shaking wrapper. It
 * bleeds 8 px past the wrapper on every side, so the shake never uncovers the
 * wall behind the panorama at the edges.
 */
export default function GGLowTimeFx({ state, className }: GGLowTimeFxProps) {
  if (!state.enabled) return null
  return (
    <>
      {state.active && (
        <div
          aria-hidden
          className={cn('gg-lt-vignette pointer-events-none absolute -inset-2', className)}
          data-beat={state.heartbeat || undefined}
          data-still={state.reduced || undefined}
          style={{ ['--gg-lt-i' as string]: state.intensity.toFixed(3) }}
        >
          <span className="gg-lt-glow" />
          <span className="gg-lt-edge" />
          {state.heartbeat && <span className="gg-lt-beat" />}
        </div>
      )}
      {/* Always mounted while enabled, so the announcement lands in a live
          region that already exists. Its text appears once per round, when
          the window opens, and stays put until the round ends. */}
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {state.active ? `${secondsPhrase(state.threshold)} rundy.` : ''}
      </span>
    </>
  )
}
