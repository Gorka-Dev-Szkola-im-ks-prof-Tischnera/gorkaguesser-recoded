/**
 * Room types for the learn-the-school map.
 *
 * A closed vocabulary rather than free text, because the marker art and the
 * filter chips both key off it — and because "sala lekcyjna" / "klasa" /
 * "sala" typed three different ways by the same person on three evenings is
 * exactly how a small content set becomes unusable.
 *
 * The schema stores it as a bare `String` (this repo has no Prisma enums), so
 * this list is the only thing keeping it honest. Validate against it on write.
 */

export const ROOM_TYPES = [
  'classroom',
  'lab',
  'gym',
  'canteen',
  'library',
  'office',
  'toilet',
  'stairs',
  'lift',
  'corridor',
  'outside',
  'other',
] as const

export type RoomType = (typeof ROOM_TYPES)[number]

export function isRoomType(value: unknown): value is RoomType {
  return typeof value === 'string' && (ROOM_TYPES as readonly string[]).includes(value)
}

/** Polish label and the marker colour for each type. */
export const ROOM_TYPE_META: Record<RoomType, { label: string; colour: string; ink: string }> = {
  classroom: { label: 'Sala lekcyjna', colour: 'var(--gg-yellow)', ink: '#141118' },
  lab: { label: 'Pracownia', colour: 'var(--gg-lime)', ink: '#141118' },
  gym: { label: 'Sala gimnastyczna', colour: 'var(--gg-orange)', ink: '#141118' },
  canteen: { label: 'Stołówka', colour: '#FF9E3D', ink: '#141118' },
  library: { label: 'Biblioteka', colour: 'var(--gg-cyan)', ink: '#141118' },
  office: { label: 'Sekretariat / gabinet', colour: 'var(--gg-purple)', ink: '#FFFFFF' },
  toilet: { label: 'Toalety', colour: '#8FB8FF', ink: '#141118' },
  stairs: { label: 'Schody', colour: '#C2B2D8', ink: '#141118' },
  lift: { label: 'Winda', colour: '#B18FE0', ink: '#141118' },
  corridor: { label: 'Korytarz', colour: '#9587AE', ink: '#141118' },
  outside: { label: 'Na zewnątrz', colour: '#7FD1A8', ink: '#141118' },
  other: { label: 'Inne', colour: 'var(--gg-pink)', ink: '#FFFFFF' },
}

/**
 * The marker art for a room type.
 *
 * Every type currently falls back to the generic `explorePin`, because the
 * room-type markers specced in ASSET_PROMPTS.md §4.2 have not been generated
 * yet. This map is where they get wired in — one line each, no other change.
 */
export function roomTypeArt(): 'explorePin' {
  return 'explorePin'
}

/**
 * Circle, box or pin.
 *
 * A circle is one tap and one drag, which is what an admin standing in a room
 * with a phone can actually do. A box is what a classroom is, and drawing one as
 * a circle either spills into the corridor or misses the corners. A pin is a
 * single point: the same marker the puzzle reveal drops on the answer, for a
 * door, a locker row, or anything that has a spot rather than a footprint.
 * Still no polygons; a polygon editor would not earn its vertex handles.
 */
export const AREA_SHAPES = ['circle', 'rect', 'pin'] as const
export type AreaShape = (typeof AREA_SHAPES)[number]

export function isAreaShape(value: unknown): value is AreaShape {
  return typeof value === 'string' && (AREA_SHAPES as readonly string[]).includes(value)
}

export interface MapAreaDTO {
  id: number
  building: string
  floor: number
  x: number
  y: number
  /** Used when `shape` is "circle". */
  radius: number
  shape: AreaShape
  /** Used when `shape` is "rect", in floor-plan pixels. A pin uses neither. */
  width: number
  height: number
  name: string
  description: string
  roomType: RoomType
  orderIndex: number
  isPublished: boolean
  /** The 360 you stand in to see this room, if one is linked. */
  panoramaId: number | null
}

/**
 * A 360 as Eksploruj sees it.
 *
 * `imageUrl` is the real path here, unlike in a game round — this is the one
 * surface that is *meant* to tell you where a photo was taken.
 */
export interface ExplorePanoramaDTO {
  id: number
  name: string
  description: string
  building: string
  floor: number
  x: number
  y: number
  imageUrl: string
  /** Radians of yaw that point at the top of the plan, or null if uncalibrated. */
  northYaw: number | null
  hotspotCount: number
}

/** A label anchored to a direction inside a 360. */
export interface PanoramaHotspotDTO {
  id: number
  yaw: number
  pitch: number
  name: string
  description: string
  roomType: RoomType
}

/**
 * A neighbouring 360 you can walk to, as the bottom strip renders it.
 *
 * `bearing` is the compass angle from here to there across the floor plan, in
 * radians clockwise from map-up. The arrow is drawn at that angle; when the
 * current panorama has a `northYaw` the strip also counter-rotates with the live
 * camera, so "left" on screen really is left.
 */
export interface ExploreNeighbourDTO {
  id: number
  name: string
  /** Floor-plan pixels. */
  distance: number
  bearing: number
}

/** Half the floor plan — beyond this, "walk to the next photo" is a lie. */
export const NEIGHBOUR_MAX_DISTANCE_PX = 700

/** Enough directions to feel like a junction, few enough to fit at 360px. */
export const NEIGHBOUR_LIMIT = 5

/**
 * Nearest panoramas on the same floor, as arrows to walk through.
 *
 * Nearest-by-distance rather than an admin-authored graph: a graph is a second
 * content job on top of the descriptions this feature is already waiting for,
 * and on a floor plan where every photo is a few metres from the next one, the
 * nearest few *are* the ones you can walk to.
 */
export function neighboursOf<T extends { id: number; name: string; building: string; floor: number; x: number; y: number }>(
  from: T,
  all: T[],
  limit: number = NEIGHBOUR_LIMIT,
): ExploreNeighbourDTO[] {
  return all
    .filter((p) => p.id !== from.id && p.building === from.building && p.floor === from.floor)
    .map((p) => {
      const dx = p.x - from.x
      const dy = p.y - from.y
      return {
        id: p.id,
        name: p.name,
        distance: Math.hypot(dx, dy),
        // Clockwise from map-up. `y` grows downward on the plan, hence -dy.
        bearing: Math.atan2(dx, -dy),
      }
    })
    .filter((n) => n.distance <= NEIGHBOUR_MAX_DISTANCE_PX)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit)
}
