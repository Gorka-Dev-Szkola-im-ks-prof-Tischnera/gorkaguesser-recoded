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
 * room-type markers specced in docs/archive/asset-prompts.md §4.2 have not been generated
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
 * A neighbouring 360 you can walk to: one arrow on the floor of the sphere.
 *
 * `bearing` is the compass angle from here to there across the floor plan, in
 * radians clockwise from map-up. Inside the sphere the arrow sits at yaw
 * `northYaw + bearing`, which is why an uncalibrated panorama cannot draw them
 * on the floor at all.
 */
export interface ExploreNeighbourDTO {
  id: number
  name: string
  /** Floor-plan pixels. */
  distance: number
  bearing: number
  /**
   * The room the neighbour stands in, when an area on the plan covers it.
   * "Bistro" tells a new student where an arrow goes; "Panorama 29" does not.
   */
  place: string | null
  /** Its photo, so the viewer can start loading it while you hover the arrow. */
  imageUrl: string | null
}

/* ── Angles ──────────────────────────────────────────────────────────────────
   Two conventions meet here and must never be mixed up:

     yaw       photo-sphere-viewer's own angle inside one photo, radians,
               0 at the centre of the image, growing to the right
     bearing   compass angle on the floor plan, radians clockwise from map-up

   `northYaw` is the yaw that looks at map-up, so for a calibrated panorama
   yaw = northYaw + bearing. Every conversion goes through the two helpers
   below, so the sign is decided once. */

export const TWO_PI = Math.PI * 2

/** Any angle folded into [0, 2π), the range photo-sphere-viewer reports yaw in. */
export function normalizeAngle(rad: number): number {
  const r = rad % TWO_PI
  return r < 0 ? r + TWO_PI : r
}

/** The signed shortest turn from `from` to `to`, in (-π, π]. */
export function angleDelta(from: number, to: number): number {
  const d = normalizeAngle(to - from)
  return d > Math.PI ? d - TWO_PI : d
}

/** The yaw inside a calibrated panorama that looks along a plan bearing. */
export function yawForBearing(northYaw: number, bearing: number): number {
  return normalizeAngle(northYaw + bearing)
}

/** The plan bearing a calibrated panorama is looking along at a given yaw. */
export function bearingForYaw(northYaw: number, yaw: number): number {
  return normalizeAngle(yaw - northYaw)
}

/** Compass bearing from one plan point to another. `y` grows downward, hence -dy. */
export function bearingBetween(from: { x: number; y: number }, to: { x: number; y: number }): number {
  return normalizeAngle(Math.atan2(to.x - from.x, -(to.y - from.y)))
}

/* ── Where things are ──────────────────────────────────────────────────── */

type Placed = Pick<MapAreaDTO, 'building' | 'floor' | 'x' | 'y' | 'shape' | 'width' | 'height' | 'radius' | 'name'>

/** How close to a pin counts as standing at it, in plan pixels (about 2 m). */
const PIN_REACH_PX = 50

/** Whether a plan point lies inside an area's footprint. A pin has none, so "near" stands in. */
export function areaContains(area: Placed, x: number, y: number): boolean {
  if (area.shape === 'rect') {
    return Math.abs(x - area.x) <= area.width / 2 && Math.abs(y - area.y) <= area.height / 2
  }
  const reach = area.shape === 'pin' ? PIN_REACH_PX : area.radius
  return Math.hypot(x - area.x, y - area.y) <= reach
}

/**
 * The room a point stands in, named the way the admin named it on the plan.
 *
 * The smallest footprint wins, so a pin for "Biblioteka" drawn inside a box for
 * the whole wing names the spot, not the wing.
 */
export function placeAt<A extends Placed>(
  point: { building: string; floor: number; x: number; y: number },
  areas: A[],
): A | null {
  let best: A | null = null
  let bestSize = Infinity
  for (const a of areas) {
    if (a.building !== point.building || a.floor !== point.floor) continue
    if (!areaContains(a, point.x, point.y)) continue
    const size = a.shape === 'rect' ? a.width * a.height : a.shape === 'pin' ? 0 : Math.PI * a.radius * a.radius
    if (size < bestSize) {
      best = a
      bestSize = size
    }
  }
  return best
}

/** Distance from a point to the edge of an area's footprint; 0 inside it. */
function distanceToArea(area: Placed, x: number, y: number): number {
  if (area.shape === 'rect') {
    const dx = Math.max(0, Math.abs(x - area.x) - area.width / 2)
    const dy = Math.max(0, Math.abs(y - area.y) - area.height / 2)
    return Math.hypot(dx, dy)
  }
  const d = Math.hypot(x - area.x, y - area.y)
  return area.shape === 'pin' ? d : Math.max(0, d - area.radius)
}

/**
 * The rooms right next to a point, nearest first, for a 360 that stands in a
 * corridor rather than in a room: "Obok: Bistro, Psycholog" says where you are
 * when the photo's own name is "Panorama 27". About five metres of reach.
 */
export function roomsNear<A extends Placed>(
  point: { building: string; floor: number; x: number; y: number },
  areas: A[],
  reach = 130,
  limit = 2,
): A[] {
  return areas
    .filter((a) => a.building === point.building && a.floor === point.floor)
    .map((a) => ({ a, d: distanceToArea(a, point.x, point.y) }))
    .filter(({ d }) => d <= reach)
    .sort((p, q) => p.d - q.d)
    .slice(0, limit)
    .map(({ a }) => a)
}

/* ── Walking ───────────────────────────────────────────────────────────── */

/**
 * How far an arrow may reach, in plan pixels (25 px = 1 m).
 *
 * 18 m covers the next photo along any corridor in the building. Beyond it the
 * arrow skips past rooms nobody photographed, so the far limit only applies to
 * a panorama that would otherwise be left with fewer than two ways out.
 */
export const NEIGHBOUR_NEAR_PX = 450
export const NEIGHBOUR_MAX_DISTANCE_PX = 700

/** Enough directions to feel like a junction, few enough to tell apart on the floor. */
export const NEIGHBOUR_LIMIT = 6

/**
 * Two arrows closer than this would sit on top of each other on the floor, and
 * the far one is reached by walking through the near one anyway.
 */
export const NEIGHBOUR_MIN_SEPARATION = (26 * Math.PI) / 180

/**
 * The panoramas you can walk to from here: one arrow per direction.
 *
 * Nearest-first, the way Street View links a street: of two photos that lie
 * the same way, only the nearer one gets an arrow, because the farther one is
 * the next step after it. That also stops a long corridor sprouting a fan of
 * five arrows that all point down it.
 *
 * Nearest-by-distance rather than an admin-authored graph: a graph is a second
 * content job, and on a plan where every photo is a few metres from the next
 * one, the nearest few are the ones you can walk to.
 */
export function neighboursOf<T extends { id: number; name: string; building: string; floor: number; x: number; y: number; imageUrl?: string }>(
  from: T,
  all: T[],
  areas: Placed[] = [],
  limit: number = NEIGHBOUR_LIMIT,
): ExploreNeighbourDTO[] {
  const candidates = all
    .filter((p) => p.id !== from.id && p.building === from.building && p.floor === from.floor)
    .map((p) => ({ p, distance: Math.hypot(p.x - from.x, p.y - from.y), bearing: bearingBetween(from, p) }))
    // Two photos taken on the same spot are the same place twice.
    .filter((c) => c.distance >= 1 && c.distance <= NEIGHBOUR_MAX_DISTANCE_PX)
    .sort((a, b) => a.distance - b.distance)

  const nearCount = candidates.filter((c) => c.distance <= NEIGHBOUR_NEAR_PX).length
  const reach = nearCount >= 2 ? NEIGHBOUR_NEAR_PX : NEIGHBOUR_MAX_DISTANCE_PX

  const kept: typeof candidates = []
  for (const c of candidates) {
    if (c.distance > reach) break
    if (kept.some((k) => Math.abs(angleDelta(k.bearing, c.bearing)) < NEIGHBOUR_MIN_SEPARATION)) continue
    kept.push(c)
    if (kept.length >= limit) break
  }

  return kept.map(({ p, distance, bearing }) => ({
    id: p.id,
    name: p.name,
    distance,
    bearing,
    place: placeAt(p, areas)?.name ?? null,
    imageUrl: p.imageUrl ?? null,
  }))
}

/**
 * The 360 to open when somebody picks a room, and which way to face in it.
 *
 * In order: the panorama the admin linked to the room; one taken inside it;
 * the nearest one on the same floor, within the walk's own reach. `bearing` is
 * from the viewpoint to the room's centre, so a calibrated sphere can open
 * already looking at it.
 */
export function viewpointFor<P extends { id: number; building: string; floor: number; x: number; y: number }>(
  area: Placed & { panoramaId: number | null },
  panoramas: P[],
): { panorama: P; bearing: number | null } | null {
  const sameFloor = panoramas.filter((p) => p.building === area.building && p.floor === area.floor)
  const linked = area.panoramaId !== null ? panoramas.find((p) => p.id === area.panoramaId) : undefined
  const inside = sameFloor
    .filter((p) => areaContains(area, p.x, p.y))
    .sort((a, b) => Math.hypot(a.x - area.x, a.y - area.y) - Math.hypot(b.x - area.x, b.y - area.y))[0]
  const nearest = sameFloor
    .map((p) => ({ p, d: Math.hypot(p.x - area.x, p.y - area.y) }))
    .filter(({ d }) => d <= NEIGHBOUR_MAX_DISTANCE_PX)
    .sort((a, b) => a.d - b.d)[0]?.p

  const panorama = linked ?? inside ?? nearest
  if (!panorama) return null
  // Standing in the middle of the room there is nothing to turn towards.
  const away = Math.hypot(area.x - panorama.x, area.y - panorama.y) > 30
  return { panorama, bearing: away ? bearingBetween(panorama, area) : null }
}
