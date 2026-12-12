import { MAP_SIZE_PX } from '@/lib/constants'
import type { PlanBox } from '@/lib/floorPlanMeta'

/**
 * The map's view, in plan terms only, so it means the same thing in any
 * container: `zoom` 1 fits the building's frame inside the viewport, and
 * (cx, cy) is the plan point in the middle of the viewport. A rotated phone,
 * a resized drawer or a map revealed from a hidden tab keeps showing the
 * same place without a re-fit.
 */
export interface PlanView {
  zoom: number
  cx: number
  cy: number
}

/**
 * A one-off request to move the view. Each one carries a `seq`: a new seq is
 * a new request, the same seq again is ignored, so a parent can hold the last
 * command in state without it re-firing on every render.
 */
export type ViewCommand = { seq: number; glide?: boolean } & (
  | { type: 'zoomIn' | 'zoomOut' | 'reset' }
  /** Put a point in the middle, at least `minZoom`. With `onlyIfOutside`
   *  (0..0.5), leave the view alone while the point is already inside that
   *  margin of the viewport. */
  | { type: 'centre'; x: number; y: number; minZoom?: number; onlyIfOutside?: number }
  /** Fit a box (plan px) inside the viewport. */
  | { type: 'frame'; box: PlanBox; minSpan?: number }
)

export const MIN_ZOOM = 0.8
/** The closest view: this many screen pixels per plan pixel. */
const MAX_SCREEN_PER_PLAN = 4
/** Breathing room around the building at zoom 1, in screen pixels. */
const FIT_PAD = 10
export const ZOOM_STEP = 1.35

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Screen pixels per plan pixel at zoom 1. */
export function fitScale(w: number, h: number, frame: PlanBox): number {
  if (w <= 0 || h <= 0) return 0
  const bw = Math.max(1, frame[2] - frame[0])
  const bh = Math.max(1, frame[3] - frame[1])
  return Math.max(0.01, Math.min((w - FIT_PAD * 2) / bw, (h - FIT_PAD * 2) / bh))
}

export function maxZoom(fitK: number): number {
  return fitK > 0 ? Math.max(2, MAX_SCREEN_PER_PLAN / fitK) : 8
}

export function fittedView(frame: PlanBox): PlanView {
  return { zoom: 1, cx: (frame[0] + frame[2]) / 2, cy: (frame[1] + frame[3]) / 2 }
}

/** Keeps the zoom in range and the middle of the view over the building. */
export function clampView(v: PlanView, frame: PlanBox, fitK: number): PlanView {
  const zoom = clamp(Number.isFinite(v.zoom) ? v.zoom : 1, MIN_ZOOM, maxZoom(fitK))
  return {
    zoom,
    cx: clamp(Number.isFinite(v.cx) ? v.cx : MAP_SIZE_PX / 2, frame[0], frame[2]),
    cy: clamp(Number.isFinite(v.cy) ? v.cy : MAP_SIZE_PX / 2, frame[1], frame[3]),
  }
}

/** Zoom by `factor` about a viewport point, keeping the plan point under it put. */
export function zoomAbout(
  v: PlanView,
  factor: number,
  lx: number,
  ly: number,
  w: number,
  h: number,
  frame: PlanBox,
  fitK: number,
): PlanView {
  if (fitK <= 0) return v
  const k0 = fitK * v.zoom
  const px = v.cx + (lx - w / 2) / k0
  const py = v.cy + (ly - h / 2) / k0
  const zoom = clamp(v.zoom * factor, MIN_ZOOM, maxZoom(fitK))
  const k1 = fitK * zoom
  return clampView({ zoom, cx: px - (lx - w / 2) / k1, cy: py - (ly - h / 2) / k1 }, frame, fitK)
}

/**
 * The view a command asks for, or null when it asks for nothing (a centre on
 * a point that is already in view).
 */
export function applyViewCommand(
  cmd: ViewCommand,
  v: PlanView,
  w: number,
  h: number,
  frame: PlanBox,
  fitK: number,
): PlanView | null {
  switch (cmd.type) {
    case 'zoomIn':
      return zoomAbout(v, ZOOM_STEP, w / 2, h / 2, w, h, frame, fitK)
    case 'zoomOut':
      return zoomAbout(v, 1 / ZOOM_STEP, w / 2, h / 2, w, h, frame, fitK)
    case 'reset':
      return fittedView(frame)
    case 'centre': {
      const zoom = Math.max(v.zoom, cmd.minZoom ?? v.zoom)
      if (cmd.onlyIfOutside !== undefined && zoom === v.zoom && fitK > 0) {
        const k = fitK * v.zoom
        const sx = (cmd.x - v.cx) * k + w / 2
        const sy = (cmd.y - v.cy) * k + h / 2
        const m = cmd.onlyIfOutside
        if (sx > w * m && sx < w * (1 - m) && sy > h * m && sy < h * (1 - m)) return null
      }
      return clampView({ zoom, cx: cmd.x, cy: cmd.y }, frame, fitK)
    }
    case 'frame': {
      if (fitK <= 0) return null
      const span = cmd.minSpan ?? 0
      const bw = Math.max(cmd.box[2] - cmd.box[0], span, 1)
      const bh = Math.max(cmd.box[3] - cmd.box[1], span, 1)
      const zoom = Math.min((w - FIT_PAD * 2) / (bw * fitK), (h - FIT_PAD * 2) / (bh * fitK))
      return clampView(
        { zoom, cx: (cmd.box[0] + cmd.box[2]) / 2, cy: (cmd.box[1] + cmd.box[3]) / 2 },
        frame,
        fitK,
      )
    }
  }
}
