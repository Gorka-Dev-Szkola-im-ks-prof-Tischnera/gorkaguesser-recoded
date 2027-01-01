'use client'

import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Btn } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { plNumber } from '@/components/site/format'
import { MAP_PIXELS_PER_METER, MAX_SCORE_DISTANCE_PX } from '@/lib/constants'
import { PERFECT_RADIUS_PX, calculateRoundScore } from '@/lib/scoreUtils'

/** plan-2.svg, in the pixels the score is counted in. */
const PLAN = { w: 1961, h: 1133 }
/** Not a place from the game: a spot in a corridor to measure from. */
const SPOT = { x: 0.615 * PLAN.w, y: 0.56 * PLAN.h }
const FIRST_PIN = { x: 0.47 * PLAN.w, y: 0.5 * PLAN.h }
const STEPS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
const ARROWS = MAP_PIXELS_PER_METER

const between = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const across = (px: number) => `${((px / PLAN.w) * 100).toFixed(2)}%`
const down = (px: number) => `${((px / PLAN.h) * 100).toFixed(2)}%`
/** The pin never leaves the plan, not even its head. */
const inside = (x: number, y: number) => ({ x: between(x, 0.01 * PLAN.w, 0.99 * PLAN.w), y: between(y, 0.04 * PLAN.h, 0.99 * PLAN.h) })

/** Move a pin over a plan and see what it is worth. Counted with the game's own function. */
export function PinDemo() {
  const { phone } = useLayout()
  const [pin, setPin] = useState(FIRST_PIN)
  const [wrong, setWrong] = useState(false)
  const held = useRef(false)
  const { score } = calculateRoundScore({ building: 'WF-1', floor: wrong ? 2 : 1, ...pin }, { building: 'WF-1', floor: 1, ...SPOT })
  const miss = Math.hypot(pin.x - SPOT.x, pin.y - SPOT.y)
  const perfect = miss <= PERFECT_RADIUS_PX
  const metres = `${plNumber(miss / MAP_PIXELS_PER_METER)} m od celu.`
  const head = wrong ? 'Złe piętro, zawsze zero.' : perfect ? `Idealnie! ${metres}` : metres
  const note = wrong ? 'Odległość już nic nie zmieni.' : perfect ? 'Zielone kółko to komplet punktów.' : score ? 'Przesuń pinezkę po planie i zobacz, co się zmienia.' : 'Za daleko. Zacznij od właściwego korytarza.'

  const put = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    setPin(inside(((e.clientX - box.left) / box.width) * PLAN.w, ((e.clientY - box.top) / box.height) * PLAN.h))
  }
  const key = (e: KeyboardEvent) => {
    const by = STEPS[e.key]
    if (!by) return
    e.preventDefault()
    setPin((p) => inside(p.x + by[0] * ARROWS, p.y + by[1] * ARROWS))
  }
  const line = { x1: SPOT.x, y1: SPOT.y, x2: pin.x, y2: pin.y }

  return (
    <section className="gdw" aria-label="Sprawdź, ile wart jest strzał">
      <div className="gwr"><div className="gdm">
        <div
          className={`gdb ${wrong ? 'bad' : ''}`}
          role="application"
          tabIndex={0}
          aria-label="Plan piętra. Strzałki przesuwają pinezkę o metr"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            held.current = true
            put(e)
          }}
          onPointerMove={(e) => held.current && put(e)}
          onPointerUp={() => { held.current = false }}
          onPointerCancel={() => { held.current = false }}
          onKeyDown={key}
        >
          <span className="pl plan-2" />
          <span className="rg r0" style={{ left: across(SPOT.x), top: down(SPOT.y), width: across(2 * (MAX_SCORE_DISTANCE_PX + PERFECT_RADIUS_PX)) }} />
          <span className="rg r1" style={{ left: across(SPOT.x), top: down(SPOT.y), width: across(2 * PERFECT_RADIUS_PX) }} />
          <svg aria-hidden viewBox={`0 0 ${PLAN.w} ${PLAN.h}`}>
            {!wrong && <><line {...line} stroke="#141118" strokeWidth={phone ? 24 : 16} /><line {...line} stroke="#ff3d9a" strokeWidth={phone ? 13 : 8} /></>}
          </svg>
          <span className="tgt" style={{ left: across(SPOT.x), top: down(SPOT.y) }}><i className="ic i-flag" /></span>
          <span className="me" style={{ left: across(pin.x), top: down(pin.y) }}><i className="ic ic-pin" /></span>
        </div>
      </div></div>
      <div className="gds">
        <span className="gnum" aria-hidden>{score}</span>
        <p><span aria-hidden>{head}</span><small>{note}</small></p>
        <span className="sr-only" role="status">{`${score} punktów. ${head}`}</span>
        <div className="gdf">
          <Btn small tone={wrong ? 'c' : 'l'} aria-pressed={!wrong} onClick={() => setWrong(false)}>Dobre piętro</Btn>
          <Btn small tone={wrong ? undefined : 'c'} aria-pressed={wrong} onClick={() => setWrong(true)}>Złe piętro</Btn>
        </div>
      </div>
    </section>
  )
}
