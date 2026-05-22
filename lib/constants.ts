export const ROUNDS_PER_GAME = 5
export const MAX_ROUND_SCORE = 500
export const MAX_SCORE_DISTANCE_PX = 500
export const COINS_PER_SCORE_POINT = 0.1
export const XP_PER_COIN = 1.0
export const XP_BASE = 100
export const XP_MULTIPLIER = 1.07
export const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
export const FLOORS = [1, 2, 3, 4, 5] as const
export type Floor = (typeof FLOORS)[number]
export type Building = 'WF-1' | 'WF-2'

export const FLOOR_MAP_IMAGES: Record<Building, Partial<Record<Floor, string>>> = {
  'WF-1': {
    1: '/maps/gg_floor_1.png',
    2: '/maps/gg_floor_2.png',
    3: '/maps/gg_floor_3.png',
    4: '/maps/gg_floor_4.png',
    5: '/maps/gg_floor_5.png',
  },
  'WF-2': {
    1: '/maps/wf2_floor_1.png',
    2: '/maps/wf2_floor_2.png',
  },
}

/** Display label for a floor pill — building 1 uses P1-P5, building 2 uses WF-1/WF-2 */
export function floorLabel(building: Building, floor: Floor): string {
  if (building === 'WF-2') return `WF-${floor}`
  return `P${floor}`
}

/** Display label for a building tab */
export const BUILDING_LABELS: Record<Building, string> = {
  'WF-1': 'Budynek 1',
  'WF-2': 'WF',
}
