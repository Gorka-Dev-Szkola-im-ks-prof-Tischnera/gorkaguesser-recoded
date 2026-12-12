/**
 * What the playable map covers right now, worded for copy.
 *
 * The landing page used to promise "2 budynki" and "hala WF" while the hall
 * sat in DISABLED_BUILDINGS with no floor plans. Copy that talks about the map
 * reads from here instead, so switching a building on in lib/constants.ts
 * updates every sentence that mentions it.
 */
import {
  AVAILABLE_BUILDINGS,
  FLOOR_MAP_IMAGES,
  FLOORS,
  floorLabel,
  type Building,
  type Floor,
} from '@/lib/constants'

/** Polish noun form for a count: 1 piętro, 2 piętra, 5 pięter, 22 piętra. */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

/** Floors of a building that have a plan to put the pin on. */
export function mappedFloors(building: Building): Floor[] {
  return FLOORS.filter((f) => FLOOR_MAP_IMAGES[building][f] !== undefined)
}

/** "P1–P5" for the main building, "WF-1–WF-2" for the hall. */
export function floorRange(building: Building): string {
  const floors = mappedFloors(building)
  if (floors.length === 0) return ''
  const first = floorLabel(building, floors[0])
  const last = floorLabel(building, floors[floors.length - 1])
  return first === last ? first : `${first}–${last}`
}

/** The main school building: floors P1 to P5. */
const MAIN_BUILDING: Building = 'WF-1'
/** The sports hall, the "WF" tab on the map. */
const HALL_BUILDING: Building = 'WF-2'

export const PLAYABLE_BUILDING_COUNT = AVAILABLE_BUILDINGS.length
export const PLAYABLE_FLOOR_COUNT = AVAILABLE_BUILDINGS.reduce((n, b) => n + mappedFloors(b).length, 0)
/** Whether the sports hall is on the map, so copy may mention "hala WF". */
export const HALL_PLAYABLE = AVAILABLE_BUILDINGS.includes(HALL_BUILDING)
/** Floor range of the main building, e.g. "P1–P5". */
export const MAIN_FLOOR_RANGE = floorRange(MAIN_BUILDING)

/** "1 budynek · 5 pięter" */
export const MAP_COVERAGE_CHIP =
  `${PLAYABLE_BUILDING_COUNT} ${plural(PLAYABLE_BUILDING_COUNT, 'budynek', 'budynki', 'budynków')} · ` +
  `${PLAYABLE_FLOOR_COUNT} ${plural(PLAYABLE_FLOOR_COUNT, 'piętro', 'piętra', 'pięter')}`
