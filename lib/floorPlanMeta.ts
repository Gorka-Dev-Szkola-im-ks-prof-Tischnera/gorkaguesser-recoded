/**
 * The light half of the floor plans: where the files are, where the building
 * sits on each sheet, room names, label anchors and legend wording. Safe to
 * import from client components (about 11 KB). Room polygons and walls live
 * in lib/floorPlans.ts.
 */
import { FLOOR_MAP_IMAGES, MAP_SIZE_PX, type Building } from './constants'
import { FLOOR_PLAN_META } from './floorPlanMeta.generated'
import type { FloorMeta, LegendKind, PlanBox, PlanFloor } from './floorPlanTypes'

export type { FixtureKind, FloorMeta, FloorRoomMeta, LegendKind, PlanBox, PlanFloor, RoomKind } from './floorPlanTypes'

export const PLAN_FLOORS: readonly PlanFloor[] = [1, 2, 3, 4, 5]

/** The building that has vector plans. The gym (WF-2) is a picture, drawn by scripts/maps/draw-wf.mjs. */
export const VECTOR_PLAN_BUILDING: Building = 'WF-1'

/**
 * Vector plans are on unless NEXT_PUBLIC_MAP_SVG=off, which brings back the
 * PNG copies of the plans in the same map UI (same coordinates, same controls).
 * Inlined at build time, so it is the same on server and client.
 */
export const FLOOR_PLAN_SVG_ENABLED = process.env.NEXT_PUBLIC_MAP_SVG !== 'off'

function planFloor(building: Building, floor: number): PlanFloor | null {
  if (building !== VECTOR_PLAN_BUILDING) return null
  return floor === 1 || floor === 2 || floor === 3 || floor === 4 || floor === 5 ? floor : null
}

/** Public URL of the SVG plan, or null when this floor only has a PNG. */
export function floorPlanSvgSrc(building: Building, floor: number): string | null {
  const f = planFloor(building, floor)
  return f ? `/maps/clean/gg_floor_${f}.svg` : null
}

/** Public URL of the PNG sheet, or null when there is none. */
export function floorPlanPngSrc(building: Building, floor: number): string | null {
  return (FLOOR_MAP_IMAGES[building] as Record<number, string | undefined>)[floor] ?? null
}

/**
 * The one image of a floor for places that show the plan as a plain picture
 * (a thumbnail, a background): the vector plan when it is on and exists, the
 * PNG sheet otherwise. Same 2000 x 2000 space either way, so any crop or
 * background offset computed in plan pixels holds for both.
 */
export function floorPlanImageSrc(building: Building, floor: number): string | null {
  return (FLOOR_PLAN_SVG_ENABLED ? floorPlanSvgSrc(building, floor) : null) ?? floorPlanPngSrc(building, floor)
}

/** Generated meta for a floor, or null for floors without a vector plan. */
export function floorPlanMeta(building: Building, floor: number): FloorMeta | null {
  const f = planFloor(building, floor)
  return f ? FLOOR_PLAN_META[f] : null
}

const WHOLE_SHEET: PlanBox = [0, 0, MAP_SIZE_PX, MAP_SIZE_PX]

/**
 * Where the building sits on the 2000 x 2000 sheet, so the map can crop the
 * empty paper and the PNG legend away. The whole sheet for unknown floors.
 */
export function floorPlanBounds(building: Building, floor: number): PlanBox {
  return floorPlanMeta(building, floor)?.bounds ?? WHOLE_SHEET
}

/** The union of every floor's bounds, so switching floors keeps the framing. */
export function buildingBounds(building: Building): PlanBox {
  if (building !== VECTOR_PLAN_BUILDING) return WHOLE_SHEET
  let [x0, y0, x1, y1] = FLOOR_PLAN_META[1].bounds
  for (const f of PLAN_FLOORS) {
    const b = FLOOR_PLAN_META[f].bounds
    x0 = Math.min(x0, b[0])
    y0 = Math.min(y0, b[1])
    x1 = Math.max(x1, b[2])
    y1 = Math.max(y1, b[3])
  }
  return [x0, y0, x1, y1]
}

/** Polish legend wording, in legend order. */
export const LEGEND_LABELS: Record<LegendKind, string> = {
  klasa: 'Klasa',
  korytarz: 'Korytarz',
  pomieszczenie: 'Pomieszczenie',
  klatka: 'Klatka schodowa',
  schody: 'Schody',
  wc: 'WC',
  wyjscie: 'Wyjście',
  szafki: 'Szafki',
  niedostepne: 'Niedostępne',
  nieistniejace: 'Nieistniejące',
}

/** Legend order: what a player looks for first. */
export const LEGEND_ORDER: readonly LegendKind[] = [
  'klasa',
  'korytarz',
  'pomieszczenie',
  'klatka',
  'schody',
  'wc',
  'wyjscie',
  'szafki',
  'niedostepne',
  'nieistniejace',
]
