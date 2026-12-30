import type { Building, Floor } from '@/lib/constants'
import type { PlanPoint } from '@/components/map/FloorPlanCanvas'
import type { ExplorePanoramaDTO } from '@/lib/mapAreas'
import type { Leg } from './useSchoolWalk'

/** A dot of the route every this many plan pixels, about two metres. */
const DOT_EVERY = 46

const isOn = (p: ExplorePanoramaDTO, building: Building, floor: Floor) => p.building === building && p.floor === floor

/** The dots of a route on one floor: grey behind you, pink ahead. */
export function routeDots(legs: readonly Leg[], building: Building, floor: Floor): (PlanPoint & { done: boolean })[] {
  return legs.flatMap(({ from, to, done }) => {
    if (!isOn(from, building, floor) || !isOn(to, building, floor)) return []
    const n = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / DOT_EVERY))
    return Array.from({ length: n }, (_, k) => ({ x: from.x + ((to.x - from.x) * (k + 1)) / n, y: from.y + ((to.y - from.y) * (k + 1)) / n, done }))
  })
}

/** Where a route leaves the floor, and what the stairs there say. */
export const routeExits = (legs: readonly Leg[], building: Building, floor: Floor) => legs.filter((l) => !l.done && isOn(l.from, building, floor) && !isOn(l.to, building, floor))

/** Every stop of a route on one floor: what the plan closes in on. */
export const routeStops = (legs: readonly Leg[], building: Building, floor: Floor): PlanPoint[] => legs.flatMap((l) => [l.from, l.to]).filter((p) => isOn(p, building, floor))
