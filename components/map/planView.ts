import type { Building } from '@/lib/constants'
import type { PlanBox } from '@/lib/floorPlanMeta'

/**
 * The maths of the plan behind its window: no React and no DOM, so every rule of the zoom can be read (and tried) in one place.
 * The rules are the design's (docs/design, "Floor plans"): towards the finger, soft past the ends, never past the edge of the plan at rest.
 */

export interface PlanPoint {
  x: number
  y: number
}

/**
 * What the window shows, in plan terms only, so it means the same thing in any container: `zoom` 1 fits the building's frame inside the
 * window, and (cx, cy) is the plan point in the middle of it. A turned phone, a resized drawer or a map revealed from a hidden tab keeps
 * showing the same place without a re-fit.
 */
export interface PlanView {
  zoom: number
  cx: number
  cy: number
}

/** The window itself, in its own pixels, and what it may show. */
export interface PlanWindow {
  w: number
  h: number
  /** the part of the sheet that fits at zoom 1 */
  frame: PlanBox
  /** the closest zoom */
  max: number
}

/**
 * A one-off request to move the view. Each one carries a `seq`: a new seq is a new request, the same seq again is ignored, so a parent can
 * hold the last command in state without it re-firing on every render. `glide: false` jumps.
 */
export type ViewCommand = { seq: number; glide?: boolean } & (
  | { type: 'zoomIn' | 'zoomOut' | 'reset' }
  /** Put a point in the middle, at least `minZoom`. With `onlyIfOutside` (0..0.5), leave the view alone while the point is already inside that margin of the window. */
  | { type: 'centre'; x: number; y: number; minZoom?: number; onlyIfOutside?: number }
  /** Fit a box (plan px) inside the window. */
  | { type: 'frame'; box: PlanBox; minSpan?: number }
  /** Close in on a few points with room for the pins that stand on them, no closer than `most`. */
  | { type: 'fit'; points: readonly PlanPoint[]; most?: number }
)

/** The crop each building was redrawn for, the same for all its floors: the plan never changes size when the floor or the building does. */
const FRAMES: Record<Building, PlanBox> = {
  'WF-1': [10, 419, 1971, 1552],
  'WF-2': [484, 706, 1495, 1290.1],
}

export const planFrame = (building: Building): PlanBox => FRAMES[building]

/** One press of + or -. */
export const ZOOM_STEP = 1.7
/** How long the view travels, in ms, by what asked for it. */
export const TRAVEL = { wheel: 170, step: 240, settle: 260, all: 280, move: 420, fit: 620 } as const

/** How far a pinch may go past the two ends before it stops. It springs back when the fingers leave. */
const SOFT_MIN = 0.7
const SOFT_MAX = 1.3
const RUBBER = 0.35
/** Breathing room around a framed box, in window pixels. */
const FRAME_PAD = 10

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Window pixels per plan pixel at zoom 1. */
export function fitScale({ w, h, frame }: PlanWindow): number {
  if (w <= 0 || h <= 0) return 0
  return Math.max(0.001, Math.min(w / Math.max(1, frame[2] - frame[0]), h / Math.max(1, frame[3] - frame[1])))
}

export function wholeView({ frame }: Pick<PlanWindow, 'frame'>): PlanView {
  return { zoom: 1, cx: (frame[0] + frame[2]) / 2, cy: (frame[1] + frame[3]) / 2 }
}

/** The middle of the view along one axis: inside the plan's edges, or the plan's own middle while all of it fits. */
function bound(at: number, from: number, to: number, seen: number): number {
  return seen >= to - from ? (from + to) / 2 : clamp(at, from + seen / 2, to - seen / 2)
}

/** The same zoom, with the window kept on the plan. */
function onPlan(v: PlanView, win: PlanWindow): PlanView {
  const k = fitScale(win) * v.zoom
  if (!(k > 0)) return v
  return { zoom: v.zoom, cx: bound(v.cx, win.frame[0], win.frame[2], win.w / k), cy: bound(v.cy, win.frame[1], win.frame[3], win.h / k) }
}

/** Where a view comes to rest: a zoom within the limits and no empty paper past the plan's edge. */
export function restView(v: PlanView, win: PlanWindow): PlanView {
  const whole = wholeView(win)
  return onPlan({
    zoom: clamp(Number.isFinite(v.zoom) ? v.zoom : 1, 1, win.max),
    cx: Number.isFinite(v.cx) ? v.cx : whole.cx,
    cy: Number.isFinite(v.cy) ? v.cy : whole.cy,
  }, win)
}

/** A new zoom that leaves the plan point under (lx, ly) of the window where it is. */
function around(v: PlanView, zoom: number, lx: number, ly: number, win: PlanWindow): PlanView {
  const fit = fitScale(win)
  if (fit <= 0) return v
  const gain = 1 / (fit * v.zoom) - 1 / (fit * zoom)
  return { zoom, cx: v.cx + (lx - win.w / 2) * gain, cy: v.cy + (ly - win.h / 2) * gain }
}

/** Buttons, keys, the wheel and a double tap: `factor` closer around a point of the window, inside the limits. */
export function zoomAbout(v: PlanView, factor: number, lx: number, ly: number, win: PlanWindow): PlanView {
  return onPlan(around(v, clamp(v.zoom * factor, 1, win.max), lx, ly, win), win)
}

/** Two fingers: past either end every further step counts for less, and the plan may come off its edge until they let go. */
export function pinchAbout(v: PlanView, factor: number, lx: number, ly: number, win: PlanWindow): PlanView {
  const past = (v.zoom < 1 && factor < 1) || (v.zoom > win.max && factor > 1)
  const next = around(v, clamp(v.zoom * factor ** (past ? RUBBER : 1), SOFT_MIN, win.max * SOFT_MAX), lx, ly, win)
  return next.zoom > 1 ? onPlan(next, win) : next
}

/** The plan dragged by (dx, dy) window pixels. */
export function dragBy(v: PlanView, dx: number, dy: number, win: PlanWindow): PlanView {
  const k = fitScale(win) * v.zoom
  if (!(k > 0)) return v
  if (v.zoom < 1) return { ...v, cx: v.cx - (dx / k) * 0.3, cy: v.cy - (dy / k) * 0.3 }
  return onPlan({ zoom: v.zoom, cx: v.cx - dx / k, cy: v.cy - dy / k }, win)
}

/** A moment between two views. Every point travels in a straight line, so the spot under the cursor stays under it all the way. */
export function between(a: PlanView, b: PlanView, p: number): PlanView {
  const q = 1 - (1 - p) ** 3
  return { zoom: 1 / (1 / a.zoom + (1 / b.zoom - 1 / a.zoom) * q), cx: a.cx + (b.cx - a.cx) * q, cy: a.cy + (b.cy - a.cy) * q }
}

function frameBox(x0: number, y0: number, x1: number, y1: number, win: PlanWindow, most: number, pad = 0): PlanView {
  const fit = fitScale(win)
  const zoom = Math.min(most, (win.w - pad * 2) / (Math.max(1, x1 - x0) * fit), (win.h - pad * 2) / (Math.max(1, y1 - y0) * fit))
  return restView({ zoom, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }, win)
}

/** The view a command asks for and how long the way there takes, or null when it asks for nothing (a centre on a point that is in view). */
export function applyViewCommand(cmd: ViewCommand, v: PlanView, win: PlanWindow): { view: PlanView; ms: number } | null {
  const fit = fitScale(win)
  if (fit <= 0) return null
  switch (cmd.type) {
    case 'zoomIn':
      return { view: zoomAbout(v, ZOOM_STEP, win.w / 2, win.h / 2, win), ms: TRAVEL.step }
    case 'zoomOut':
      return { view: zoomAbout(v, 1 / ZOOM_STEP, win.w / 2, win.h / 2, win), ms: TRAVEL.step }
    case 'reset':
      return { view: wholeView(win), ms: TRAVEL.all }
    case 'centre': {
      const zoom = clamp(Math.max(v.zoom, cmd.minZoom ?? v.zoom), 1, win.max)
      if (cmd.onlyIfOutside !== undefined && zoom === v.zoom) {
        const k = fit * v.zoom
        const sx = (cmd.x - v.cx) * k + win.w / 2
        const sy = (cmd.y - v.cy) * k + win.h / 2
        const m = cmd.onlyIfOutside
        if (sx > win.w * m && sx < win.w * (1 - m) && sy > win.h * m && sy < win.h * (1 - m)) return null
      }
      return { view: restView({ zoom, cx: cmd.x, cy: cmd.y }, win), ms: TRAVEL.move }
    }
    case 'frame': {
      const span = cmd.minSpan ?? 0
      const [x0, y0, x1, y1] = cmd.box
      const wide = Math.max(0, span - (x1 - x0)) / 2
      const high = Math.max(0, span - (y1 - y0)) / 2
      return { view: frameBox(x0 - wide, y0 - high, x1 + wide, y1 + high, win, win.max, FRAME_PAD), ms: TRAVEL.move }
    }
    case 'fit': {
      if (!cmd.points.length) return null
      const xs = cmd.points.map((p) => p.x)
      const ys = cmd.points.map((p) => p.y)
      const w = win.frame[2] - win.frame[0]
      const h = win.frame[3] - win.frame[1]
      // A pin stands above its point, so there is more room at the top.
      const view = frameBox(Math.min(...xs) - w * 0.09, Math.min(...ys) - h * 0.2, Math.max(...xs) + w * 0.09, Math.max(...ys) + h * 0.12, win, Math.min(win.max, cmd.most ?? 2.6))
      return { view, ms: TRAVEL.fit }
    }
  }
}
