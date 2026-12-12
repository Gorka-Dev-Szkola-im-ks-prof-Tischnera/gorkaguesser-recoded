/**
 * Shapes of the generated floor-plan data (lib/floorPlan*.generated.ts).
 * Kept apart from lib/floorPlans.ts so the small meta module can be imported
 * on the client without pulling the wall geometry along.
 */

export type PlanFloor = 1 | 2 | 3 | 4 | 5

/** What a room is, read from the colour marking on the drawing. */
export type RoomKind =
  | 'klasa'
  | 'wc'
  | 'niedostepne'
  | 'nieistniejace'
  | 'korytarz'
  | 'pomieszczenie'
  | 'klatka'

/** Zones drawn inside a room rather than as one. */
export type FixtureKind = 'wyjscie' | 'szafki'

/** Everything the legend can list. `schody` is the stairs layer. */
export type LegendKind = RoomKind | FixtureKind | 'schody'

/** [x0, y0, x1, y1] in plan pixels, x1/y1 exclusive. */
export type PlanBox = [number, number, number, number]

export interface FloorRoomMeta {
  /** Stable while the drawing does not change: `p{floor}-r{nn}`. */
  id: string
  kind: RoomKind
  /** Polish display name. The kind label unless overrides.json names it. */
  name: string
  /** True when the name came from overrides.json, not from the kind. */
  named: boolean
  /** Point well inside the room for its label. */
  anchor: [number, number]
  /** Area in square plan pixels (625 px² = 1 m²). */
  area: number
}

export interface FloorMeta {
  /** Building footprint on this floor, for cropping the view. */
  bounds: PlanBox
  /** Kinds present on this floor, for the legend. */
  kinds: LegendKind[]
  rooms: FloorRoomMeta[]
}

export type FloorPlanMetaTable = Record<PlanFloor, FloorMeta>

export interface FloorGeometry {
  /** Room id -> outline as a flat [x0, y0, x1, y1, ...] ring. */
  rooms: Record<string, number[]>
  /** Wall body outlines, flat rings, even-odd (inner rings are holes). */
  walls: number[][]
}

export type FloorPlanGeometryTable = Record<PlanFloor, FloorGeometry>
