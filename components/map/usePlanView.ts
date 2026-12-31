'use client'

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { MAP_SIZE_PX } from '@/lib/constants'
import { prefersReducedMotion } from '@/lib/reducedMotion'
import { windowPoints } from './planPointer'
import {
  TRAVEL,
  ZOOM_STEP,
  applyViewCommand,
  between,
  clamp,
  dragBy,
  fitScale,
  pinchAbout,
  restView,
  wholeView,
  zoomAbout,
  type PlanPoint,
  type PlanView,
  type PlanWindow,
  type ViewCommand,
} from './planView'

/** A press the parent claimed (see `onPressStart`). */
export interface PressHandler {
  /** Every move once the press has become a drag. `dx`/`dy` are plan px since the press. */
  move?: (p: { plan: PlanPoint; dx: number; dy: number }) => void
  /** The press ended. `moved` false means it stayed a tap. */
  end?: (p: { plan: PlanPoint; moved: boolean; cancelled: boolean; target: HTMLElement }) => void
}

/** A press becomes a drag after this many px; until then it may still be a tap. */
const DRAG_PX = 6
const DOUBLE_TAP_MS = 320
const DOUBLE_TAP_PX = 26
const KEY_PAN_PX = 80

type Press =
  | { kind: 'plan' }
  /** `dx`, `dy`: from the finger to the tip of the pin */
  | { kind: 'pin'; dx: number; dy: number }
  | { kind: 'claimed'; from: PlanPoint; handler: PressHandler }

/** The middle of the fingers and how far apart they are, in the page's pixels. */
type Fingers = { x: number; y: number; apart: number }
interface Hand {
  press: Press
  x: number
  y: number
  moved: boolean
  last: Fingers
}
/** `loose`: on its way or held past an end by two fingers, so it is drawn as it is. Otherwise it is kept within the limits. */
type Shown = { view: PlanView; loose: boolean }

/** Whether anybody has zoomed a plan since the page was loaded: the hint has done its job. */
let zoomedBefore = false

const isControl = (el: HTMLElement) => Boolean(el.closest('button, a, input, select, textarea, [data-ui]'))
const onSheet = (p: PlanPoint) => ({ x: clamp(p.x, 0, MAP_SIZE_PX), y: clamp(p.y, 0, MAP_SIZE_PX) })

/**
 * The view of one plan and everything that moves it: a finger or the mouse drags, two fingers and the wheel zoom towards themselves, a
 * double tap comes closer (and from the closest goes back to the whole plan), the keyboard pans and zooms, the parent sends commands.
 *
 * A press is not captured until it moves further than a finger wobbles, so buttons drawn on the plan stay ordinary buttons. Whatever
 * is marked `data-ui` never starts a gesture.
 */
export function usePlanView({
  root,
  win,
  measured,
  initial,
  command,
  pin,
  onTap,
  onPressStart,
  onPinDrag,
  onKey,
}: {
  root: RefObject<HTMLDivElement | null>
  win: PlanWindow
  measured: boolean
  initial: PlanView | null
  command: ViewCommand | null
  pin: PlanPoint | null
  onTap?: (point: PlanPoint, info: { target: HTMLElement }) => void
  onPressStart?: (info: { plan: PlanPoint; target: HTMLElement }) => PressHandler | null | undefined
  onPinDrag?: (point: PlanPoint, phase: 'move' | 'end') => void
  /** a key the plan itself has no use for; true when it was used */
  onKey?: (key: string) => boolean
}) {
  const [shown, setShown] = useState<Shown>(() => ({ view: initial ?? wholeView(win), loose: false }))
  const [dragging, setDragging] = useState(false)
  const [used, setUsed] = useState(() => zoomedBefore)
  const [firstSeq, setFirstSeq] = useState<number | null>(null)
  const [started, setStarted] = useState(false)
  const place = win.frame.join()
  const [seenPlace, setSeenPlace] = useState(place)

  const live = useRef(shown)
  const goal = useRef<PlanView | null>(null)
  const raf = useRef(0)
  const tick = useRef(0)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const hand = useRef<Hand | null>(null)
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null)
  const obeyed = useRef<number | null>(null)
  /* True while the player aims with a pointer (a click focuses the plan). Enter then belongs to the game's "Zgadnij" instead of putting
     the pin in the middle of the view; panning or zooming with the keyboard hands Enter back to the plan. */
  const aiming = useRef(false)

  // Another building is another frame: start from all of it.
  if (place !== seenPlace) {
    setSeenPlace(place)
    setShown({ view: wholeView(win), loose: false })
  }
  // A command that was waiting for the first layout decides the first picture, without a journey.
  if (measured && !started) {
    setStarted(true)
    setFirstSeq(command?.seq ?? null)
    const first = command && applyViewCommand(command, restView(shown.view, win), win)
    if (first) setShown({ view: first.view, loose: false })
  }

  const view = shown.loose || !measured ? shown.view : restView(shown.view, win)
  if (!used && view.zoom > 1.05) setUsed(true)

  useLayoutEffect(() => {
    live.current = shown
  }, [shown])
  useEffect(() => {
    if (used) zoomedBefore = true
  }, [used])
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const now = () => (live.current.loose ? live.current.view : restView(live.current.view, win))

  function show(next: Shown) {
    live.current = next
    setShown(next)
  }

  function stop() {
    cancelAnimationFrame(raf.current)
    goal.current = null
  }

  /** On the way already, it changes course without losing a frame: the wheel sends a new goal on every one of them. */
  function glide(to: PlanView, ms: number) {
    const from = now()
    const began = goal.current ? tick.current : performance.now()
    const still = ms <= 0 || prefersReducedMotion()
    stop()
    goal.current = to
    const step = (t: number) => {
      const p = still ? 1 : clamp((t - began) / ms, 0, 1)
      tick.current = t
      show(p < 1 ? { view: between(from, to, p), loose: true } : { view: to, loose: false })
      if (p < 1) raf.current = requestAnimationFrame(step)
      else goal.current = null
    }
    raf.current = requestAnimationFrame(step)
  }

  // A command is a new one when its number is, however often the parent hands over the same one.
  const obey = useEffectEvent((cmd: ViewCommand) => {
    if (cmd.seq === firstSeq || cmd.seq === obeyed.current) return
    obeyed.current = cmd.seq
    const next = applyViewCommand(cmd, goal.current ?? now(), win)
    if (next) glide(next.view, cmd.glide === false ? 0 : next.ms)
  })
  useEffect(() => {
    if (measured && command) obey(command)
  }, [measured, command])

  /* ---------------------------------------------------------------- pointers */

  const local = () => windowPoints(root.current, win.w, win.h)

  function planAt(at: PlanPoint): PlanPoint {
    const v = now()
    const k = fitScale(win) * v.zoom
    return { x: v.cx + (at.x - win.w / 2) / k, y: v.cy + (at.y - win.h / 2) / k }
  }

  function fingers(): Fingers {
    const [p, q = p] = [...pointers.current.values()]
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, apart: Math.hypot(p.x - q.x, p.y - q.y) }
  }

  function take(el: HTMLElement) {
    for (const id of pointers.current.keys()) {
      try {
        el.setPointerCapture(id)
      } catch {
        // that finger is already up
      }
    }
    setDragging(true)
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement
    if (!measured || target.closest('[data-ui]') || (e.pointerType === 'mouse' && e.button !== 0)) return
    if (e.isPrimary) pointers.current.clear()
    if (pointers.current.size > 1) return
    const at = local()?.(e.clientX, e.clientY)
    if (!at) return
    aiming.current = true
    stop()
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (pointers.current.size === 2) {
      // A second finger makes it a pinch: whatever the first one was doing is off.
      const held = hand.current?.press
      if (held?.kind === 'claimed') held.handler.end?.({ plan: planAt(at), moved: hand.current?.moved ?? false, cancelled: true, target })
      hand.current = { press: { kind: 'plan' }, x: e.clientX, y: e.clientY, moved: true, last: fingers() }
      take(e.currentTarget)
      return
    }

    const plan = planAt(at)
    let press: Press = { kind: 'plan' }
    if (onPinDrag && pin && target.closest('[data-fp-pin]')) {
      const k = fitScale(win) * now().zoom
      press = { kind: 'pin', dx: (pin.x - plan.x) * k, dy: (pin.y - plan.y) * k }
    } else {
      const handler = onPressStart?.({ plan, target })
      if (handler) press = { kind: 'claimed', from: plan, handler }
    }
    hand.current = { press, x: e.clientX, y: e.clientY, moved: false, last: fingers() }
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const h = hand.current
    if (!h || !pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (!h.moved) {
      if (Math.hypot(e.clientX - h.x, e.clientY - h.y) < DRAG_PX) return
      h.moved = true
      take(e.currentTarget)
    }
    const to = local()
    if (!to) return
    const at = to(e.clientX, e.clientY)
    if (h.press.kind === 'pin') {
      onPinDrag?.(onSheet(planAt({ x: at.x + h.press.dx, y: at.y + h.press.dy })), 'move')
      return
    }
    if (h.press.kind === 'claimed') {
      const plan = planAt(at)
      h.press.handler.move?.({ plan, dx: plan.x - h.press.from.x, dy: plan.y - h.press.from.y })
      return
    }
    const next = fingers()
    const [was, is] = [to(h.last.x, h.last.y), to(next.x, next.y)]
    let v = dragBy(now(), is.x - was.x, is.y - was.y, win)
    if (pointers.current.size === 2 && h.last.apart > 0) v = pinchAbout(v, next.apart / h.last.apart, is.x, is.y, win)
    h.last = next
    show({ view: v, loose: v.zoom < 1 || v.zoom > win.max })
  }

  function finish(e: PointerEvent<HTMLDivElement>, cancelled: boolean) {
    const h = hand.current
    if (!pointers.current.delete(e.pointerId) || !h) return
    if (pointers.current.size) {
      // One finger of a pinch is left: it goes on dragging from where it is.
      h.last = fingers()
      return
    }
    hand.current = null
    setDragging(false)
    if (live.current.loose) glide(restView(live.current.view, win), TRAVEL.settle)

    const at = local()?.(e.clientX, e.clientY)
    if (!at) return
    const target = e.target as HTMLElement
    if (h.press.kind === 'claimed') {
      h.press.handler.end?.({ plan: planAt(at), moved: h.moved, cancelled, target })
      return
    }
    if (h.press.kind === 'pin') {
      if (h.moved && !cancelled) onPinDrag?.(onSheet(planAt({ x: at.x + h.press.dx, y: at.y + h.press.dy })), 'end')
      return
    }
    if (h.moved || cancelled) return

    // A clean tap. Two in quick succession come closer instead.
    const before = lastTap.current
    if (!isControl(target) && before && e.timeStamp - before.t < DOUBLE_TAP_MS && Math.hypot(e.clientX - before.x, e.clientY - before.y) < DOUBLE_TAP_PX) {
      lastTap.current = null
      if (now().zoom >= win.max - 0.2) glide(wholeView(win), TRAVEL.all)
      else glide(zoomAbout(now(), 2, at.x, at.y, win), TRAVEL.settle)
      return
    }
    lastTap.current = { t: e.timeStamp, x: e.clientX, y: e.clientY }
    const p = planAt(at)
    if (p.x >= 0 && p.y >= 0 && p.x <= MAP_SIZE_PX && p.y <= MAP_SIZE_PX) onTap?.(p, { target })
  }

  /* The wheel over the plan zooms it and must not scroll the page. React's onWheel is passive, hence the listener of its own. */
  const onWheel = useEffectEvent((e: WheelEvent) => {
    e.preventDefault()
    const at = measured ? local()?.(e.clientX, e.clientY) : null
    if (!at) return
    const d = clamp(e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 300 : 1), -140, 140)
    glide(zoomAbout(goal.current ?? now(), Math.exp(-d * (e.ctrlKey ? 0.011 : 0.0024)), at.x, at.y, win), TRAVEL.wheel)
  })
  useEffect(() => {
    const el = root.current
    if (!el) return
    const listener = (e: WheelEvent) => onWheel(e)
    el.addEventListener('wheel', listener, { passive: false })
    return () => el.removeEventListener('wheel', listener)
  }, [root])

  /* ---------------------------------------------------------------- buttons and keys */

  const zoomBy = (factor: number) => glide(zoomAbout(goal.current ?? now(), factor, win.w / 2, win.h / 2, win), TRAVEL.step)
  const showAll = () => glide(wholeView(win), TRAVEL.all)

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget || e.ctrlKey || e.metaKey || e.altKey || !measured) return
    const v = goal.current ?? now()
    const step = (e.shiftKey ? 3 : 1) * KEY_PAN_PX
    const pan = (dx: number, dy: number) => glide(dragBy(v, -dx * step, -dy * step, win), TRAVEL.step)
    switch (e.key) {
      case 'ArrowLeft': pan(-1, 0); break
      case 'ArrowRight': pan(1, 0); break
      case 'ArrowUp': pan(0, -1); break
      case 'ArrowDown': pan(0, 1); break
      case '+':
      case '=': zoomBy(ZOOM_STEP); break
      case '-':
      case '_': zoomBy(1 / ZOOM_STEP); break
      case '0': showAll(); break
      case 'Enter':
        if (!onTap || aiming.current) return
        onTap({ x: v.cx, y: v.cy }, { target: e.currentTarget })
        break
      default:
        if (!onKey?.(e.key)) return
    }
    if (e.key.startsWith('Arrow') || '+=-_0'.includes(e.key)) aiming.current = false
    e.preventDefault()
  }

  return {
    view,
    dragging,
    /** nobody has zoomed yet: show how */
    fresh: !used,
    zoomBy,
    showAll,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: PointerEvent<HTMLDivElement>) => finish(e, false),
      onPointerCancel: (e: PointerEvent<HTMLDivElement>) => finish(e, true),
      onKeyDown,
    },
  }
}
