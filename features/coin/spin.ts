/** Where the coin stands and how fast it goes: degrees, and degrees per millisecond. */
export interface Turn {
  ry: number
  rx: number
  v: number
}
export const FIRST_TURN: Readonly<Turn> = { ry: -28, rx: -9, v: 0.03 }

/** What it settles to when nobody touches it. */
const CRUISE = 0.026
const TILT = FIRST_TURN.rx
/** A flick faster than this would only flicker. */
const FASTEST = 1.1
const TILT_MOST = 46
/** One width of the coin under the finger turns it by so many degrees. */
const BY_WIDTH = 210
const BY_HEIGHT = 130
/** A finger that moves less than this is a tap, or the start of a scroll. */
const SLOP = 6

const between = (x: number, most: number) => Math.max(-most, Math.min(most, x))

/**
 * Turns the coin in `el` (CSS reads --ry, --rx and --sh): slowly by itself when `alone`, by hand when dragged, and a flick keeps it going.
 * It rests while it is out of sight. `turn` is kept by the caller, so the coin goes on from where it was. Returns the way to stop.
 */
export function spin(el: HTMLElement, turn: Turn, alone: boolean): () => void {
  let frame = 0
  let last = 0
  let held = false
  let letGo = 0
  let finger: { id: number; x0: number; y0: number; x: number; y: number; at: number; speed: number; drag: boolean } | null = null

  const paint = () => {
    el.style.setProperty('--ry', `${turn.ry.toFixed(2)}deg`)
    el.style.setProperty('--rx', `${turn.rx.toFixed(2)}deg`)
    el.style.setProperty('--sh', `${((((turn.ry % 360) + 360) % 360) / 3.6).toFixed(1)}%`)
  }

  const tick = (now: number) => {
    const dt = last ? Math.min(48, now - last) : 0
    last = now
    if (!held) {
      turn.ry += turn.v * dt
      turn.v += (CRUISE - turn.v) * Math.min(1, dt * 0.0014)
      turn.rx += (TILT - turn.rx) * Math.min(1, dt * 0.0022)
      paint()
    }
    frame = requestAnimationFrame(tick)
  }

  const down = (e: PointerEvent) => {
    if (e.button > 0 || finger) return
    finger = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, at: 0, speed: 0, drag: false }
    held = true
    window.clearTimeout(letGo)
    letGo = window.setTimeout(() => {
      if (!finger?.drag) held = false
    }, 400)
  }
  const move = (e: PointerEvent) => {
    if (!finger || e.pointerId !== finger.id) return
    if (!finger.drag) {
      if (Math.hypot(e.clientX - finger.x0, e.clientY - finger.y0) < SLOP) return
      finger.drag = held = true
      el.classList.add('drag')
      el.setPointerCapture(e.pointerId)
    }
    const box = el.getBoundingClientRect()
    const dx = (e.clientX - finger.x) / box.width
    const dy = (e.clientY - finger.y) / box.height
    if (finger.at) finger.speed = finger.speed * 0.6 + (dx / Math.max(1, e.timeStamp - finger.at)) * 0.4
    finger.x = e.clientX
    finger.y = e.clientY
    finger.at = e.timeStamp
    turn.ry += dx * BY_WIDTH
    turn.rx = between(turn.rx - dy * BY_HEIGHT, TILT_MOST)
    paint()
  }
  const up = (e: PointerEvent) => {
    if (!finger || e.pointerId !== finger.id) return
    if (finger.drag) {
      held = false
      // a finger that stopped before it was lifted leaves the coin where it is
      turn.v = alone && e.timeStamp - finger.at < 60 ? between(finger.speed * BY_WIDTH, FASTEST) : 0
    }
    el.classList.remove('drag')
    finger = null
  }

  const inSight = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame)
    last = 0
    if (entry.isIntersecting && alone) frame = requestAnimationFrame(tick)
  })

  paint()
  inSight.observe(el)
  el.addEventListener('pointerdown', down)
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
  el.addEventListener('pointercancel', up)
  return () => {
    cancelAnimationFrame(frame)
    window.clearTimeout(letGo)
    inSight.disconnect()
    el.classList.remove('drag')
    el.removeEventListener('pointerdown', down)
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    el.removeEventListener('pointercancel', up)
  }
}
