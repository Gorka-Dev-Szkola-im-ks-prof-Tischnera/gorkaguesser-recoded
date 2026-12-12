'use client'

import './ggGameFx.css'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { ggArt, type GGArtKey } from '@/lib/ggAssets'
import { useReducedMotion } from '@/lib/reducedMotion'

/* eslint-disable @next/next/no-img-element -- die-cut splotch art from /public
   at a fixed size; the optimiser would add a request per digit for nothing. */

/**
 * 3, 2, 1, START: big stamped digits, each slammed onto its own spray splotch.
 *
 * Two ways to drive it:
 *
 *   <GGCountdown seconds={secsLeft} />
 *     Follows a clock someone else owns (the lobby countdown, the versus
 *     "next round in" timer). Shows 3, 2 and 1 as that clock passes them and
 *     nothing otherwise; START is left to the round screen that follows, so
 *     the two never both shout it. Never blocks input.
 *
 *   <GGCountdown auto onDone={start} />
 *     Runs itself from mount: 3, 2, 1, START, `stepMs` apiece, then onDone.
 *     For a round start whose clock waits on it (solo, guest). `from={0}`
 *     plays START alone. With `blocking` it covers the panorama and swallows
 *     the pointer, so nobody gets a free look before the clock starts.
 *
 * CSS-driven (components/gg/ggGameFx.css). Under reduced motion it is
 * instant: the auto mode calls onDone on the next tick and draws nothing, and
 * the follow mode draws plain digits with no stamp.
 *
 * Rendered into document.body, `position: fixed` at z 125: above the game
 * root (100) and the map sheet (120), below the cookie banner (130). The
 * portal is what lets it sit inside a tilted, transformed lobby card.
 */

type DigitStyle = { ink: string; splat: GGArtKey; tilt: string }

const DIGIT_STYLE: Record<number, DigitStyle> = {
  3: { ink: 'var(--gg-yellow)', splat: 'splotchBlue', tilt: '-6deg' },
  2: { ink: 'var(--gg-cyan)', splat: 'splotchMagenta', tilt: '5deg' },
  1: { ink: 'var(--gg-pink)', splat: 'splotchGold', tilt: '-3deg' },
}

type FollowProps = {
  /** Whole seconds left on the parent's clock. */
  seconds: number | null
  auto?: false
  /** The highest number shown. Default 3. */
  from?: number
  className?: string
}

type AutoProps = {
  auto: true
  /** First number. Default 3; 0 plays START alone. */
  from?: number
  /** Length of each step. Default 650 ms. */
  stepMs?: number
  /** How long START holds before onDone. Default 550 ms. */
  startMs?: number
  /** Dark scrim that blocks the pointer. Default true. */
  blocking?: boolean
  onDone: () => void
  className?: string
}

export type GGCountdownProps = FollowProps | AutoProps

const subscribeNothing = () => () => {}

/** True once mounted in a browser; false on the server and while hydrating. */
function useClientReady(): boolean {
  return useSyncExternalStore(subscribeNothing, () => true, () => false)
}

function Digit({ n }: { n: number }) {
  const style = DIGIT_STYLE[n] ?? DIGIT_STYLE[1]
  return (
    <div className="gg-cd-stage">
      <img key={`s${n}`} src={ggArt(style.splat)} alt="" aria-hidden draggable={false} className="gg-cd-splat" />
      <span key={`r${n}`} aria-hidden className="gg-cd-ring" />
      <span
        key={`d${n}`}
        aria-hidden
        className="gg-cd-digit"
        style={{ ['--gg-cd-ink' as string]: style.ink, ['--gg-cd-tilt' as string]: style.tilt }}
      >
        {n}
      </span>
    </div>
  )
}

function Start() {
  return (
    <div className="gg-cd-stage">
      <img src={ggArt('splotchMint')} alt="" aria-hidden draggable={false} className="gg-cd-splat" />
      <span aria-hidden className="gg-cd-ring" />
      <span aria-hidden className="gg-cd-start">Start!</span>
    </div>
  )
}

function FollowCountdown({ seconds, from = 3, className }: FollowProps) {
  const ready = useClientReady()
  if (!ready || seconds === null || seconds < 1 || seconds > from) return null
  return createPortal(
    <div className={`gg-cd ${className ?? ''}`} data-soft role="timer" aria-label={`Start za ${seconds}`}>
      <Digit n={seconds} />
    </div>,
    document.body,
  )
}

function AutoCountdown({ from = 3, stepMs = 650, startMs = 550, blocking = true, onDone, className }: AutoProps) {
  const ready = useClientReady()
  const reduced = useReducedMotion()
  const [step, setStep] = useState(from)
  const onDoneRef = useRef(onDone)
  useEffect(() => { onDoneRef.current = onDone }, [onDone])

  useEffect(() => {
    if (reduced) {
      const id = setTimeout(() => onDoneRef.current(), 0)
      return () => clearTimeout(id)
    }
    const timers: ReturnType<typeof setTimeout>[] = []
    for (let i = 1; i <= from; i++) {
      timers.push(setTimeout(() => setStep(from - i), stepMs * i))
    }
    timers.push(setTimeout(() => onDoneRef.current(), stepMs * from + startMs))
    return () => timers.forEach(clearTimeout)
  }, [reduced, from, stepMs, startMs])

  if (!ready || reduced) return null
  return createPortal(
    <div
      className={`gg-cd ${className ?? ''}`}
      data-blocking={blocking || undefined}
      role="timer"
      aria-label={step > 0 ? `Start za ${step}` : 'Start'}
    >
      {blocking && <span aria-hidden className="gg-dots pointer-events-none absolute inset-0" />}
      {step > 0 ? <Digit key={step} n={step} /> : <Start />}
    </div>,
    document.body,
  )
}

export default function GGCountdown(props: GGCountdownProps) {
  if (props.auto) return <AutoCountdown {...props} />
  return <FollowCountdown {...props} />
}
