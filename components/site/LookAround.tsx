'use client'

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useLayout } from '@/components/redesign/useLayout'
import { prefersReducedMotion } from '@/lib/reducedMotion'

/** The picture is 2:1 and drawn a fifth taller than its box: one full turn is this many heights of the box. */
const TURN = 2.4
const KEY_STEP = 20

/** A photo of the school to look around in, by hand or with the arrows. It is only a picture that wraps sideways: no 3D for the sake of one hero. */
export function LookAround({ src, name, start = 0 }: { src: string; name: string; /** degrees */ start?: number }) {
  const { zoom } = useLayout()
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; t: number; v: number } | null>(null)
  const glide = useRef(0)
  const [deg, setDeg] = useState(start)
  useEffect(() => () => cancelAnimationFrame(glide.current), [])

  /** `px` as the finger moves: the picture follows it, so the view turns the other way */
  const turn = (px: number) => {
    const full = (box.current?.clientHeight ?? 0) * TURN
    if (full) setDeg((d) => (((d - (px / full) * 360) % 360) + 360) % 360)
  }
  const down = (e: PointerEvent<HTMLDivElement>) => {
    cancelAnimationFrame(glide.current)
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, t: e.timeStamp, v: 0 }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    const px = (e.clientX - d.x) / zoom
    drag.current = { x: e.clientX, t: e.timeStamp, v: px / Math.max(1, e.timeStamp - d.t) }
    turn(px)
  }
  const up = () => {
    let v = Math.max(-3, Math.min(3, drag.current?.v ?? 0))
    drag.current = null
    if (prefersReducedMotion() || Math.abs(v) < 0.05) return
    let last = performance.now()
    const step = (now: number) => {
      const ms = Math.min(40, now - last)
      last = now
      turn(v * ms)
      v *= 0.9955 ** ms
      if (Math.abs(v) > 0.02) glide.current = requestAnimationFrame(step)
    }
    glide.current = requestAnimationFrame(step)
  }
  const key = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -KEY_STEP, ArrowRight: KEY_STEP }[e.key]
    if (!by) return
    e.preventDefault()
    setDeg((d) => (d + by + 360) % 360)
  }

  return (
    <div
      ref={box}
      className="ghp"
      role="slider"
      tabIndex={0}
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={359}
      aria-valuenow={Math.round(deg) % 360}
      aria-valuetext={`obrót o ${Math.round(deg) % 360} stopni`}
      // Counted in the height of the frame around it (cqh), which the server's HTML and the browser agree on.
      style={{ backgroundImage: `url(${src})`, backgroundPosition: `${((-deg / 360) * TURN * 100).toFixed(2)}cqh 50%` }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => { drag.current = null }}
      onKeyDown={key}
    />
  )
}
