/**
 * Typed access to the vector floor plans of WF-1.
 *
 * The data is generated at build time from public/maps/clean/gg_floor_N.svg by
 * scripts/maps/build-floor-data.mjs, so nothing here parses SVG. Every
 * coordinate is in the same 2000 x 2000 plan space as the PNG floor plans,
 * guesses and panoramas: a guess at (x, y) is at (x, y) here too.
 *
 * The geometry module is about 100 KB, so client components that only need
 * bounds, names or label anchors should import lib/floorPlanMeta.ts instead.
 */
import { FLOOR_PLAN_GEOMETRY } from './floorPlanData.generated'
import { FLOOR_PLAN_META } from './floorPlanMeta.generated'
import type { FloorRoomMeta, PlanFloor } from './floorPlanTypes'

export * from './floorPlanMeta'

export interface PlanPoint {
  x: number
  y: number
}

export interface FloorRoom extends FloorRoomMeta {
  floor: PlanFloor
  /** Outline as [x, y] pairs, not closed (the last point is not repeated). */
  polygon: Array<[number, number]>
}

export interface WallSegment {
  x1: number
  y1: number
  x2: number
  y2: number
}

function isFloor(floor: number): floor is PlanFloor {
  return floor === 1 || floor === 2 || floor === 3 || floor === 4 || floor === 5
}

function pairs(flat: number[]): Array<[number, number]> {
  const out: Array<[number, number]> = []
  for (let i = 0; i + 1 < flat.length; i += 2) out.push([flat[i], flat[i + 1]])
  return out
}

/** Even-odd test of a point against a flat ring. */
function inFlatRing(x: number, y: number, r: number[]): boolean {
  let inside = false
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const xi = r[i]
    const yi = r[i + 1]
    const xj = r[j]
    const yj = r[j + 1]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

const roomCache = new Map<PlanFloor, FloorRoom[]>()

/** Every traced room on a floor of WF-1, top to bottom. Empty for other floors. */
export function roomsOn(floor: number): FloorRoom[] {
  if (!isFloor(floor)) return []
  let rooms = roomCache.get(floor)
  if (!rooms) {
    const polys = FLOOR_PLAN_GEOMETRY[floor].rooms
    rooms = FLOOR_PLAN_META[floor].rooms.map((m) => ({ ...m, floor, polygon: pairs(polys[m.id] ?? []) }))
    roomCache.set(floor, rooms)
  }
  return rooms
}

/** A room by its id (`p{floor}-r{nn}`), on any floor. */
export function roomById(id: string): FloorRoom | null {
  const m = /^p([1-5])-/.exec(id)
  if (!m) return null
  return roomsOn(Number(m[1])).find((r) => r.id === id) ?? null
}

/** Is the point inside the room's outline? Walls are not part of any room. */
export function pointInRoom(point: PlanPoint, room: FloorRoom | string): boolean {
  const r = typeof room === 'string' ? roomById(room) : room
  if (!r || r.polygon.length < 3) return false
  const flat = FLOOR_PLAN_GEOMETRY[r.floor].rooms[r.id]
  return flat ? inFlatRing(point.x, point.y, flat) : false
}

/**
 * The room under a point, or null when it is on a wall or outside the
 * building. Rooms never overlap, but if a hand edit makes them, the smaller
 * one wins.
 */
export function roomAt(point: PlanPoint, floor: number): FloorRoom | null {
  let best: FloorRoom | null = null
  for (const r of roomsOn(floor)) {
    if ((!best || r.area < best.area) && pointInRoom(point, r)) best = r
  }
  return best
}

const segmentCache = new Map<PlanFloor, Float64Array>()

function wallSegmentArray(floor: PlanFloor): Float64Array {
  let segs = segmentCache.get(floor)
  if (!segs) {
    const rings = FLOOR_PLAN_GEOMETRY[floor].walls
    const n = rings.reduce((sum, r) => sum + r.length / 2, 0)
    segs = new Float64Array(n * 4)
    let k = 0
    for (const r of rings) {
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        segs[k++] = r[j]
        segs[k++] = r[j + 1]
        segs[k++] = r[i]
        segs[k++] = r[i + 1]
      }
    }
    segmentCache.set(floor, segs)
  }
  return segs
}

/**
 * The outline edges of every wall body on a floor (windows are part of the
 * wall). Door openings are gaps between bodies, so a path through a doorway
 * crosses none of these.
 */
export function wallSegments(floor: number): WallSegment[] {
  if (!isFloor(floor)) return []
  const s = wallSegmentArray(floor)
  const out: WallSegment[] = []
  for (let k = 0; k < s.length; k += 4) out.push({ x1: s[k], y1: s[k + 1], x2: s[k + 2], y2: s[k + 3] })
  return out
}

/** Is the point inside a wall body (or a window in one)? */
export function pointInWall(point: PlanPoint, floor: number): boolean {
  if (!isFloor(floor)) return false
  let inside = false
  for (const r of FLOOR_PLAN_GEOMETRY[floor].walls) if (inFlatRing(point.x, point.y, r)) inside = !inside
  return inside
}

function orient(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
}

/**
 * Does the straight segment a -> b touch a wall on this floor? True when it
 * crosses or grazes a wall outline, or runs entirely inside a wall body. A
 * segment through an open doorway is clear. False for floors without a plan.
 */
export function segmentCrossesWall(a: PlanPoint, b: PlanPoint, floor: number): boolean {
  if (!isFloor(floor)) return false
  const s = wallSegmentArray(floor)
  const minX = Math.min(a.x, b.x)
  const maxX = Math.max(a.x, b.x)
  const minY = Math.min(a.y, b.y)
  const maxY = Math.max(a.y, b.y)
  for (let k = 0; k < s.length; k += 4) {
    const x1 = s[k]
    const y1 = s[k + 1]
    const x2 = s[k + 2]
    const y2 = s[k + 3]
    if (Math.max(x1, x2) < minX || Math.min(x1, x2) > maxX || Math.max(y1, y2) < minY || Math.min(y1, y2) > maxY) continue
    const d1 = orient(x1, y1, x2, y2, a.x, a.y)
    const d2 = orient(x1, y1, x2, y2, b.x, b.y)
    const d3 = orient(a.x, a.y, b.x, b.y, x1, y1)
    const d4 = orient(a.x, a.y, b.x, b.y, x2, y2)
    // Collinear segments pass with all four at 0; the box test above already
    // proved those overlap.
    if (((d1 <= 0 && d2 >= 0) || (d1 >= 0 && d2 <= 0)) && ((d3 <= 0 && d4 >= 0) || (d3 >= 0 && d4 <= 0))) return true
  }
  // No outline crossed: the segment is all inside or all outside the walls.
  return pointInWall(a, floor)
}
