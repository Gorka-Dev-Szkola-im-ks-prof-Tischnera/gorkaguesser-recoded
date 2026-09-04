import type { Building, Floor } from '@/lib/constants'

/** A pin the player dropped, remembered together with the sheet it sits on. */
export interface PlacedPin {
  x: number
  y: number
  floor: Floor
  building: Building
  /** Bumped on every drop so the pin replays its drop animation. */
  seq: number
}

/** Where the player left the plan: which sheet, their pin, and the framing. */
export interface MapView {
  building: Building
  floor: Floor
  pin: PlacedPin | null
  zoom: number
  pan: { x: number; y: number }
  /**
   * Whether `zoom` and `pan` come from a real fit. The map is measured against
   * a laid-out container, so a view saved before the plan ever rendered holds
   * placeholder numbers that must not be restored over a fresh fit.
   */
  fitted: boolean
}

/**
 * The map drawer is unmounted while it is closed, which throws away every bit
 * of component state with it: the floor the player picked, the pin they
 * dropped, how far they had zoomed in. Reopening it mid-round then dumped them
 * back on P1 with nothing on the plan.
 *
 * This is that state, parked outside React so it outlives the unmount. Entries
 * are keyed by round (see `persistKey` on `FloorPlanMap`), so a new round —
 * and a new panorama to find — always starts from a clean plan.
 */
const views = new Map<string, MapView>()

export function readMapView(key?: string): MapView | null {
  if (!key) return null
  return views.get(key) ?? null
}

export function writeMapView(key: string | undefined, view: MapView) {
  if (!key) return
  // Only the round in play is ever read back, so drop the rest instead of
  // letting one entry per round pile up for the length of the session.
  if (!views.has(key)) views.clear()
  views.set(key, view)
}
