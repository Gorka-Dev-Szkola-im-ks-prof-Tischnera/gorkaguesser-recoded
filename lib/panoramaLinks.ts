/**
 * Walk links between 360s: queries, the wall rule, label suggestions, the
 * suggestion generator and the fallback arrows. Server only (it imports the
 * floor-plan geometry and Prisma); the shapes are in lib/panoramaLinkTypes.ts.
 *
 * ── The wall rule ───────────────────────────────────────────────────────────
 * A walk or door link is a straight line on the plan between two panoramas on
 * one floor. If that line crosses a wall (lib/floorPlans.ts
 * segmentCrossesWall), the arrow would point through it, which is exactly the
 * bug the automatic arrows had. Such a link is refused unless an admin keeps
 * it on purpose with a reason (a glass wall, a doorway the trace closed), and
 * the reason is stored. Stairs links join two floors and are not tested.
 *
 * ── Room ids ────────────────────────────────────────────────────────────────
 * Traced room ids are positional and change on a re-trace, so nothing here
 * stores one. Labels are plain text suggested from the room under the target
 * point; the admin can edit them.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/lib/generated/prisma/client'
import { pointInWall, roomAt, roomsOn, segmentCrossesWall, type FloorRoom } from '@/lib/floorPlans'
import type { RoomKind } from '@/lib/floorPlanTypes'
import { VECTOR_PLAN_BUILDING } from '@/lib/floorPlanMeta'
import { floorLabel, type Building, type Floor } from '@/lib/constants'
import {
  NEIGHBOUR_LIMIT,
  NEIGHBOUR_MAX_DISTANCE_PX,
  NEIGHBOUR_MIN_SEPARATION,
  NEIGHBOUR_NEAR_PX,
  angleDelta,
  isAreaShape,
  neighboursOf,
  placeAt,
  type AreaShape,
  type ExploreNeighbourDTO,
} from '@/lib/mapAreas'
import {
  FORCE_REASON_MIN,
  SUGGEST_PER_PANORAMA,
  isLinkKind,
  isPlaced,
  isStairs,
  linkArrowsFrom,
  planBearing,
  type LinkArrowDTO,
  type LinkEnd,
  type LinkKind,
  type LinkPanoramaDTO,
  type LinkSuggestionDTO,
  type LinkSuggestionReport,
  type PanoramaLinkDTO,
  type BrokenLinkDTO,
} from '@/lib/panoramaLinkTypes'

export { linkCoverage } from '@/lib/panoramaLinkTypes'

/* ── Shapes ──────────────────────────────────────────────────────────────── */

/** What the plan rules need to know about a panorama. */
export interface PlanPanorama {
  id: number
  name: string
  building: string
  floor: number
  x: number
  y: number
}

/** A described area on the plan (MapArea), for labels. */
export interface LabelArea {
  building: string
  floor: number
  x: number
  y: number
  shape: AreaShape
  width: number
  height: number
  radius: number
  name: string
}

const END_SELECT = {
  id: true,
  name: true,
  building: true,
  floor: true,
  x: true,
  y: true,
  northYaw: true,
  panoramaPath: true,
  isActive: true,
  showInExplore: true,
} satisfies Prisma.PanoramaSelect

type EndRow = Prisma.PanoramaGetPayload<{ select: typeof END_SELECT }>

const LINK_INCLUDE = {
  from: { select: END_SELECT },
  to: { select: END_SELECT },
} satisfies Prisma.PanoramaLinkInclude

type LinkRow = Prisma.PanoramaLinkGetPayload<{ include: typeof LINK_INCLUDE }>

/* ── Geometry ────────────────────────────────────────────────────────────── */

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)

/** Does a straight walk from a to b cross a wall? Only meaningful on one floor of one building. */
export function crossesWall(a: PlanPanorama, b: PlanPanorama): boolean {
  if (a.building !== b.building || a.floor !== b.floor) return false
  if (a.building !== VECTOR_PLAN_BUILDING) return false
  return segmentCrossesWall(a, b, a.floor)
}

/** Is the panorama standing inside a wall body on the plan? */
export function standsInWall(p: PlanPanorama): boolean {
  return p.building === VECTOR_PLAN_BUILDING && isPlaced(p) && pointInWall(p, p.floor)
}

/* ── Labels ──────────────────────────────────────────────────────────────── */

/** What to call a room by its kind, until real names exist. */
const KIND_LABEL: Record<RoomKind, string> = {
  klasa: 'Sala',
  korytarz: 'Korytarz',
  klatka: 'Klatka schodowa',
  wc: 'WC',
  pomieszczenie: 'Pomieszczenie',
  niedostepne: 'Pomieszczenie',
  nieistniejace: 'Przejście',
}

function tracedRoom(p: PlanPanorama): FloorRoom | null {
  return p.building === VECTOR_PLAN_BUILDING ? roomAt(p, p.floor) : null
}

/**
 * The Polish label for an arrow that leads to `target`: the admin's area
 * name on the plan when one covers the spot ("Bistro"), else a named traced
 * room ("Sala 12"), else the room's kind ("Korytarz", "Sala", "Klatka
 * schodowa"), else "Przejście".
 */
export function suggestLinkLabel(target: PlanPanorama, areas: LabelArea[] = []): string {
  const area = placeAt(target, areas)
  if (area?.name.trim()) return area.name.trim()
  const room = tracedRoom(target)
  if (room?.named) return room.name
  if (room) return KIND_LABEL[room.kind] ?? 'Przejście'
  return 'Przejście'
}

/** "Schody na P2". */
export function stairsLabel(building: string, toFloor: number): string {
  return `Schody na ${floorLabel(building as Building, toFloor as Floor)}`
}

/** The default label for a link of `kind` from `from` to `to`. */
export function defaultLabel(kind: LinkKind, to: PlanPanorama, areas: LabelArea[] = []): string {
  return isStairs(kind) ? stairsLabel(to.building, to.floor) : suggestLinkLabel(to, areas)
}

/* ── Validation ──────────────────────────────────────────────────────────── */

export type LinkErrorCode =
  | 'SAME_PANORAMA'
  | 'UNPLACED'
  | 'OTHER_BUILDING'
  | 'KIND_FLOOR'
  | 'CROSSES_WALL'

export type LinkCheck =
  | { ok: true; crossesWall: boolean }
  | { ok: false; code: LinkErrorCode; message: string }

/**
 * Whether a link of `kind` from `from` to `to` may be stored. A walk or door
 * link whose line crosses a wall passes only with `forceReason` (at least
 * FORCE_REASON_MIN characters), and `crossesWall` then tells the caller to
 * store it.
 */
export function validateLink(
  kind: LinkKind,
  from: PlanPanorama,
  to: PlanPanorama,
  forceReason?: string | null,
): LinkCheck {
  if (from.id === to.id) return { ok: false, code: 'SAME_PANORAMA', message: 'Połączenie musi prowadzić do innej panoramy.' }
  if (!isPlaced(from) || !isPlaced(to)) {
    return { ok: false, code: 'UNPLACED', message: 'Obie panoramy muszą mieć miejsce na planie.' }
  }
  if (from.building !== to.building) {
    return { ok: false, code: 'OTHER_BUILDING', message: 'Połączenie nie może prowadzić do innego budynku.' }
  }
  if (kind === 'stairs_up' && !(to.floor > from.floor)) {
    return { ok: false, code: 'KIND_FLOOR', message: 'Schody w górę muszą prowadzić na wyższe piętro.' }
  }
  if (kind === 'stairs_down' && !(to.floor < from.floor)) {
    return { ok: false, code: 'KIND_FLOOR', message: 'Schody w dół muszą prowadzić na niższe piętro.' }
  }
  if (!isStairs(kind) && to.floor !== from.floor) {
    return { ok: false, code: 'KIND_FLOOR', message: 'Między piętrami prowadzą tylko schody.' }
  }
  if (isStairs(kind)) return { ok: true, crossesWall: false }

  const blocked = crossesWall(from, to)
  if (blocked && (forceReason ?? '').trim().length < FORCE_REASON_MIN) {
    return {
      ok: false,
      code: 'CROSSES_WALL',
      message: 'Ta linia przechodzi przez ścianę na planie. Podaj powód, jeśli to celowe.',
    }
  }
  return { ok: true, crossesWall: blocked }
}

/**
 * Does a stored link still pass the plan rules? A link is checked when it is
 * written, but moving a panorama afterwards (the panorama editor) can leave a
 * walk link between floors, or a line that now cuts through a wall. The
 * kept-on-purpose reason still lets a wall crossing through.
 */
export function storedLinkHolds(
  link: { kind: string; forceReason: string | null },
  from: PlanPanorama,
  to: PlanPanorama,
): LinkCheck {
  return validateLink(isLinkKind(link.kind) ? link.kind : 'walk', from, to, link.forceReason)
}

/**
 * The stored links at this panorama that no longer pass the plan rules, for
 * the editor to warn about after a move. One query.
 */
export async function brokenLinksOf(panoramaId: number): Promise<BrokenLinkDTO[]> {
  const rows = await prisma.panoramaLink.findMany({
    where: { OR: [{ fromId: panoramaId }, { toId: panoramaId }] },
    include: LINK_INCLUDE,
    orderBy: { id: 'asc' },
  })
  const out: BrokenLinkDTO[] = []
  for (const r of rows) {
    const check = storedLinkHolds(r, r.from, r.to)
    if (check.ok) continue
    const other = r.fromId === panoramaId ? r.to : r.from
    out.push({ id: r.id, otherId: other.id, otherName: other.name, message: check.message })
  }
  return out
}

/** The stairs kind that matches the floors, or null on one floor. */
export function stairsKindFor(from: PlanPanorama, to: PlanPanorama): LinkKind | null {
  if (to.floor > from.floor) return 'stairs_up'
  if (to.floor < from.floor) return 'stairs_down'
  return null
}

/* ── Reading links ───────────────────────────────────────────────────────── */

function endOf(row: EndRow): LinkEnd {
  return { id: row.id, name: row.name, floor: row.floor, x: row.x, y: row.y, northYaw: row.northYaw, imageUrl: row.panoramaPath }
}

function toDTO(row: LinkRow): PanoramaLinkDTO {
  const kind: LinkKind = isLinkKind(row.kind) ? row.kind : 'walk'
  const sameFloor = row.from.floor === row.to.floor && row.from.building === row.to.building
  return {
    id: row.id,
    fromId: row.fromId,
    toId: row.toId,
    kind,
    label: row.label,
    labelBack: row.labelBack,
    yaw: row.yaw,
    pitch: row.pitch,
    yawBack: row.yawBack,
    pitchBack: row.pitchBack,
    bidirectional: row.bidirectional,
    forceReason: row.forceReason,
    crossesWall: sameFloor && !isStairs(kind) ? crossesWall(row.from, row.to) : false,
    distance: dist(row.from, row.to),
    createdById: row.createdById,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

/**
 * The arrows one panorama draws, from its stored links. One query. Arrows to
 * panoramas that are inactive or hidden from Eksploruj are dropped unless
 * `includeHidden`. Empty when the panorama has no links: the walk view then
 * falls back to `autoNeighbours`.
 */
export async function linksFor(panoramaId: number, opts: { includeHidden?: boolean } = {}): Promise<LinkArrowDTO[]> {
  const rows = await prisma.panoramaLink.findMany({
    where: { OR: [{ fromId: panoramaId }, { toId: panoramaId, bidirectional: true }] },
    include: LINK_INCLUDE,
    orderBy: { id: 'asc' },
  })
  if (rows.length === 0) return []
  const hereRow = rows[0].fromId === panoramaId ? rows[0].from : rows[0].to
  const ends = new Map<number, LinkEnd>()
  for (const r of rows) {
    for (const end of [r.from, r.to]) {
      if (end.id === panoramaId) continue
      if (!opts.includeHidden && !(end.isActive && end.showInExplore && isPlaced(end))) continue
      ends.set(end.id, endOf(end))
    }
  }
  return linkArrowsFrom(endOf(hereRow), rows.map(toDTO), ends)
}

/**
 * Every link with an end on this floor (stairs links show on both floors).
 * One query. For the admin tool and the plan view.
 */
export async function linksForFloor(floor: number, building: string = VECTOR_PLAN_BUILDING): Promise<PanoramaLinkDTO[]> {
  const rows = await prisma.panoramaLink.findMany({
    where: { OR: [{ from: { floor, building } }, { to: { floor, building } }] },
    include: LINK_INCLUDE,
    orderBy: { id: 'asc' },
  })
  return rows.map(toDTO)
}

/** Every link in a building, for the route planner and the coverage counts. One query. */
export async function linksForBuilding(building: string = VECTOR_PLAN_BUILDING): Promise<PanoramaLinkDTO[]> {
  const rows = await prisma.panoramaLink.findMany({
    where: { from: { building } },
    include: LINK_INCLUDE,
    orderBy: { id: 'asc' },
  })
  return rows.map(toDTO)
}

/** Every panorama of a building as the admin tool draws it, placed or not. One query. */
export async function linkPanoramas(building: string = VECTOR_PLAN_BUILDING): Promise<LinkPanoramaDTO[]> {
  const rows = await prisma.panorama.findMany({
    where: { building },
    orderBy: [{ floor: 'asc' }, { id: 'asc' }],
    select: END_SELECT,
  })
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    building: p.building,
    floor: p.floor,
    x: p.x,
    y: p.y,
    isActive: p.isActive,
    showInExplore: p.showInExplore,
    northYaw: p.northYaw,
    imageUrl: p.panoramaPath,
    placed: isPlaced(p),
    inWall: standsInWall(p),
  }))
}

/** Published areas, shaped for labels. One query. */
export async function labelAreas(building: string = VECTOR_PLAN_BUILDING): Promise<LabelArea[]> {
  const rows = await prisma.mapArea.findMany({
    where: { isPublished: true, building },
    select: { building: true, floor: true, x: true, y: true, shape: true, width: true, height: true, radius: true, name: true },
  })
  return rows.map((a) => ({ ...a, shape: isAreaShape(a.shape) ? a.shape : 'circle' }))
}

/* ── Stairs ──────────────────────────────────────────────────────────────── */

/** A stairwell or flight of stairs on one floor, as a box in plan pixels. */
export interface StairZone {
  floor: number
  box: [number, number, number, number]
}

/** How close to a stair zone counts as standing at it (6 m). */
export const STAIR_REACH_PX = 150
/** Two ends of a stairs link at most this far apart on the plan (18 m). */
export const STAIR_PAIR_MAX_PX = 450
/** Flights smaller than this on both sides are drawing noise. */
const STAIR_MIN_SIDE_PX = 12

function boxOf(points: Array<[number, number]>): [number, number, number, number] {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const [x, y] of points) {
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
  }
  return [x0, y0, x1, y1]
}

/** Boxes of the drawn flights in a floor's SVG `stairs` layer. Empty if the file is missing. */
function svgStairBoxes(floor: number): Array<[number, number, number, number]> {
  try {
    const svg = readFileSync(join(process.cwd(), 'public', 'maps', 'svg', `gg_floor_${floor}.svg`), 'utf8')
    const layer = /<g id="stairs"[^>]*>([\s\S]*?)<\/g>/.exec(svg)?.[1] ?? ''
    const d = /<path\b[^>]*class="fp-stairs"[^>]*\bd="([^"]+)"/.exec(layer)?.[1] ?? ''
    const out: Array<[number, number, number, number]> = []
    for (const sub of d.split(/[Mm]/).slice(1)) {
      const nums = sub.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? []
      const pts: Array<[number, number]> = []
      for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]])
      if (pts.length < 3) continue
      const b = boxOf(pts)
      if (b[2] - b[0] >= STAIR_MIN_SIDE_PX || b[3] - b[1] >= STAIR_MIN_SIDE_PX) out.push(b)
    }
    return out
  } catch {
    return []
  }
}

const stairCache = new Map<string, StairZone[]>()

/**
 * Stairwells (traced `klatka` rooms) and drawn flights of stairs on every
 * floor of the vector-plan building. Cached for the life of the process.
 */
export function stairZones(building: string = VECTOR_PLAN_BUILDING): StairZone[] {
  if (building !== VECTOR_PLAN_BUILDING) return []
  let zones = stairCache.get(building)
  if (!zones) {
    zones = []
    for (const floor of [1, 2, 3, 4, 5]) {
      for (const r of roomsOn(floor)) {
        if (r.kind === 'klatka' && r.polygon.length >= 3) zones.push({ floor, box: boxOf(r.polygon) })
      }
      for (const box of svgStairBoxes(floor)) zones.push({ floor, box })
    }
    stairCache.set(building, zones)
  }
  return zones
}

function distToBox(p: { x: number; y: number }, b: [number, number, number, number]): number {
  const dx = Math.max(b[0] - p.x, 0, p.x - b[2])
  const dy = Math.max(b[1] - p.y, 0, p.y - b[3])
  return Math.hypot(dx, dy)
}

/* ── Suggestions ─────────────────────────────────────────────────────────── */

const pairKey = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`)

/** Of two rooms, is one a room you walk into (not a corridor or stairwell)? Then it is a door. */
function isDoorBetween(a: FloorRoom | null, b: FloorRoom | null): boolean {
  if (!a || !b || a.id === b.id) return false
  const open = (r: FloorRoom) => r.kind === 'korytarz' || r.kind === 'klatka' || r.kind === 'nieistniejace'
  return !open(a) || !open(b)
}

export interface SuggestionInput {
  panoramas: PlanPanorama[]
  /** Links already stored, by any direction. */
  links: Array<{ fromId: number; toId: number; kind: string }>
  areas?: LabelArea[]
  zones?: StairZone[]
}

/**
 * The generator, pure. For each placed panorama: its nearest neighbours on
 * the same floor within reach (18 m, or 28 m when fewer than two are that
 * close), one per direction (26 degrees apart, nearer wins), whose straight
 * line crosses no wall. Pairs are then taken shortest first while both ends
 * have fewer than SUGGEST_PER_PANORAMA links (stored ones count), so no
 * panorama ends up with more than four. Stairs: for every stair zone, the
 * closest pair of panoramas on adjacent floors that both stand within reach
 * of it (stairwells stack, so a zone drawn on either floor counts), at most
 * one per panorama and neighbouring floor.
 */
export function computeSuggestions({ panoramas, links, areas = [], zones = [] }: SuggestionInput): LinkSuggestionReport {
  const unplaced: number[] = []
  const inWall: number[] = []
  const usable: PlanPanorama[] = []
  for (const p of panoramas) {
    if (!isPlaced(p)) unplaced.push(p.id)
    else if (standsInWall(p)) inWall.push(p.id)
    else usable.push(p)
  }

  const existing = new Set(links.map((l) => pairKey(l.fromId, l.toId)))
  const degree = new Map<number, number>()
  const stairFloors = new Set<string>()
  const floorOf = new Map(panoramas.map((p) => [p.id, p.floor]))
  for (const l of links) {
    if (isStairs(isLinkKind(l.kind) ? l.kind : 'walk')) {
      stairFloors.add(`${l.fromId}>${floorOf.get(l.toId)}`)
      stairFloors.add(`${l.toId}>${floorOf.get(l.fromId)}`)
      continue
    }
    degree.set(l.fromId, (degree.get(l.fromId) ?? 0) + 1)
    degree.set(l.toId, (degree.get(l.toId) ?? 0) + 1)
  }

  const groups = new Map<string, PlanPanorama[]>()
  for (const p of usable) {
    const key = `${p.building}#${p.floor}`
    const g = groups.get(key)
    if (g) g.push(p)
    else groups.set(key, [p])
  }

  const rejected = new Map<string, { fromId: number; toId: number; distance: number }>()
  const candidates = new Map<string, { a: PlanPanorama; b: PlanPanorama; distance: number }>()
  let skippedExisting = 0
  const skippedKeys = new Set<string>()
  let oldArrows = 0
  let oldArrowsThroughWalls = 0

  for (const group of groups.values()) {
    for (const p of group) {
      const near = group
        .filter((q) => q.id !== p.id)
        .map((q) => ({ q, d: dist(p, q), bearing: planBearing(p, q) }))
        .filter((c) => c.d >= 1 && c.d <= NEIGHBOUR_MAX_DISTANCE_PX)
        .sort((a, b) => a.d - b.d)

      // What the old automatic arrows picked here, to report how many went through walls.
      const oldReach = near.filter((c) => c.d <= NEIGHBOUR_NEAR_PX).length >= 2 ? NEIGHBOUR_NEAR_PX : NEIGHBOUR_MAX_DISTANCE_PX
      const oldKept: typeof near = []
      for (const c of near) {
        if (c.d > oldReach) break
        if (oldKept.some((k) => Math.abs(angleDelta(k.bearing, c.bearing)) < NEIGHBOUR_MIN_SEPARATION)) continue
        oldKept.push(c)
        if (oldKept.length >= NEIGHBOUR_LIMIT) break
      }
      oldArrows += oldKept.length
      oldArrowsThroughWalls += oldKept.filter((c) => crossesWall(p, c.q)).length

      const clear: typeof near = []
      for (const c of near) {
        if (crossesWall(p, c.q)) {
          rejected.set(pairKey(p.id, c.q.id), { fromId: Math.min(p.id, c.q.id), toId: Math.max(p.id, c.q.id), distance: c.d })
        } else {
          clear.push(c)
        }
      }
      const reach = clear.filter((c) => c.d <= NEIGHBOUR_NEAR_PX).length >= 2 ? NEIGHBOUR_NEAR_PX : NEIGHBOUR_MAX_DISTANCE_PX
      const kept: typeof clear = []
      for (const c of clear) {
        if (c.d > reach) break
        if (kept.some((k) => Math.abs(angleDelta(k.bearing, c.bearing)) < NEIGHBOUR_MIN_SEPARATION)) continue
        kept.push(c)
        if (kept.length >= SUGGEST_PER_PANORAMA) break
      }
      for (const c of kept) {
        const key = pairKey(p.id, c.q.id)
        if (existing.has(key)) {
          if (!skippedKeys.has(key)) {
            skippedKeys.add(key)
            skippedExisting++
          }
          continue
        }
        if (!candidates.has(key)) candidates.set(key, p.id < c.q.id ? { a: p, b: c.q, distance: c.d } : { a: c.q, b: p, distance: c.d })
      }
    }
  }

  const suggestions: LinkSuggestionDTO[] = []
  for (const c of [...candidates.values()].sort((x, y) => x.distance - y.distance)) {
    if ((degree.get(c.a.id) ?? 0) >= SUGGEST_PER_PANORAMA || (degree.get(c.b.id) ?? 0) >= SUGGEST_PER_PANORAMA) continue
    degree.set(c.a.id, (degree.get(c.a.id) ?? 0) + 1)
    degree.set(c.b.id, (degree.get(c.b.id) ?? 0) + 1)
    const kind: LinkKind = isDoorBetween(tracedRoom(c.a), tracedRoom(c.b)) ? 'door' : 'walk'
    suggestions.push({
      fromId: c.a.id,
      toId: c.b.id,
      kind,
      label: suggestLinkLabel(c.b, areas),
      labelBack: suggestLinkLabel(c.a, areas),
      distance: Math.round(c.distance),
      source: 'nearest',
    })
  }
  const walkCount = suggestions.length

  // Stairs between adjacent floors, closest pair first.
  const stairPairs = new Map<string, { lo: PlanPanorama; hi: PlanPanorama; distance: number }>()
  const byFloor = (building: string, floor: number) => groups.get(`${building}#${floor}`) ?? []
  const buildings = new Set(usable.map((p) => p.building))
  for (const building of buildings) {
    for (let f = 1; f < 5; f++) {
      const lower = byFloor(building, f)
      const upper = byFloor(building, f + 1)
      if (lower.length === 0 || upper.length === 0) continue
      for (const z of zones) {
        if (z.floor !== f && z.floor !== f + 1) continue
        const atLow = lower.filter((p) => distToBox(p, z.box) <= STAIR_REACH_PX)
        const atHigh = upper.filter((p) => distToBox(p, z.box) <= STAIR_REACH_PX)
        let best: { lo: PlanPanorama; hi: PlanPanorama; distance: number } | null = null
        for (const lo of atLow) {
          for (const hi of atHigh) {
            const d = dist(lo, hi)
            if (d <= STAIR_PAIR_MAX_PX && (!best || d < best.distance)) best = { lo, hi, distance: d }
          }
        }
        if (best) stairPairs.set(pairKey(best.lo.id, best.hi.id), best)
      }
    }
  }
  for (const s of [...stairPairs.values()].sort((x, y) => x.distance - y.distance)) {
    const key = pairKey(s.lo.id, s.hi.id)
    if (existing.has(key)) {
      if (!skippedKeys.has(key)) {
        skippedKeys.add(key)
        skippedExisting++
      }
      continue
    }
    const up = `${s.lo.id}>${s.hi.floor}`
    const down = `${s.hi.id}>${s.lo.floor}`
    if (stairFloors.has(up) || stairFloors.has(down)) continue
    stairFloors.add(up)
    stairFloors.add(down)
    suggestions.push({
      fromId: s.lo.id,
      toId: s.hi.id,
      kind: 'stairs_up',
      label: stairsLabel(s.hi.building, s.hi.floor),
      labelBack: stairsLabel(s.lo.building, s.lo.floor),
      distance: Math.round(s.distance),
      source: 'stairs',
    })
  }

  const rejectedList = [...rejected.values()].sort((a, b) => a.distance - b.distance)
  return {
    suggestions,
    rejected: rejectedList,
    stats: {
      panoramas: usable.length,
      suggested: suggestions.length,
      walk: walkCount,
      stairs: suggestions.length - walkCount,
      rejectedWall: rejectedList.length,
      oldArrowsThroughWalls,
      oldArrows,
      skippedExisting,
    },
    warnings: { unplaced, inWall },
  }
}

/** Which panoramas a run looks at: the ones Eksploruj shows, or every placed one. */
export type SuggestionScope = 'explore' | 'all'

/**
 * The dry run against the database: panoramas, stored links and published
 * areas in three queries, then `computeSuggestions`. Writes nothing.
 */
export async function suggestLinks(opts: { building?: string; scope?: SuggestionScope; floors?: number[] } = {}): Promise<LinkSuggestionReport> {
  const building = opts.building ?? VECTOR_PLAN_BUILDING
  const scope = opts.scope ?? 'explore'
  const [panoramas, links, areas] = await Promise.all([
    prisma.panorama.findMany({
      where: {
        building,
        ...(scope === 'explore' ? { isActive: true, showInExplore: true } : {}),
        ...(opts.floors?.length ? { floor: { in: opts.floors } } : {}),
      },
      select: { id: true, name: true, building: true, floor: true, x: true, y: true },
      orderBy: { id: 'asc' },
    }),
    prisma.panoramaLink.findMany({ where: { from: { building } }, select: { fromId: true, toId: true, kind: true } }),
    labelAreas(building),
  ])
  return computeSuggestions({ panoramas, links, areas, zones: stairZones(building) })
}

/* ── Fallback arrows ─────────────────────────────────────────────────────── */

/**
 * The automatic arrows for a panorama without stored links, chosen exactly
 * as lib/mapAreas.ts neighboursOf chooses them (nearest per direction, 18 m
 * or 28 m reach, at most six) but only among neighbours in clear line: the
 * fallback never points through a wall either. Pure.
 */
export function autoNeighboursAmong<T extends PlanPanorama & { imageUrl?: string }>(
  from: T,
  all: T[],
  areas: LabelArea[] = [],
): ExploreNeighbourDTO[] {
  const clear = all.filter(
    (p) => p.id === from.id || (p.building === from.building && p.floor === from.floor && isPlaced(p) && !crossesWall(from, p)),
  )
  return neighboursOf(from, clear, areas).map((n) => {
    if (n.place) return n
    const target = clear.find((p) => p.id === n.id)
    const room = target ? tracedRoom(target) : null
    return room?.named ? { ...n, place: room.name } : n
  })
}

/**
 * The fallback arrows for one panorama, from the database: the visible
 * panoramas on its floor and the published areas. Three small queries.
 * Empty for an unknown or unplaced panorama.
 */
export async function autoNeighbours(panoramaId: number): Promise<ExploreNeighbourDTO[]> {
  const here = await prisma.panorama.findUnique({
    where: { id: panoramaId },
    select: { id: true, name: true, building: true, floor: true, x: true, y: true, panoramaPath: true },
  })
  if (!here || !isPlaced(here)) return []
  const [rows, areas] = await Promise.all([
    prisma.panorama.findMany({
      where: { building: here.building, floor: here.floor, isActive: true, showInExplore: true },
      select: { id: true, name: true, building: true, floor: true, x: true, y: true, panoramaPath: true },
    }),
    prisma.mapArea.findMany({
      where: { isPublished: true, building: here.building, floor: here.floor },
      select: { building: true, floor: true, x: true, y: true, shape: true, width: true, height: true, radius: true, name: true },
    }),
  ])
  const shaped = (p: typeof here) => ({ ...p, imageUrl: p.panoramaPath })
  return autoNeighboursAmong(
    shaped(here),
    rows.map(shaped),
    areas.map((a) => ({ ...a, shape: isAreaShape(a.shape) ? a.shape : 'circle' })),
  )
}

/* ── Writes ──────────────────────────────────────────────────────────────── */

/**
 * Serialises link writes: taken first inside every transaction that creates
 * links or flips one, so two admins cannot store A to B and B to A at once.
 */
export async function lockLinks(tx: Prisma.TransactionClient): Promise<void> {
  await tx.$queryRawUnsafe('SELECT 1 AS ok FROM pg_advisory_xact_lock(7006100)')
}

/** The stored link between two panoramas in either direction, inside a transaction. */
export function findPair(tx: Prisma.TransactionClient, a: number, b: number) {
  return tx.panoramaLink.findFirst({
    where: { OR: [{ fromId: a, toId: b }, { fromId: b, toId: a }] },
    select: { id: true, fromId: true, toId: true },
  })
}

/** Re-read one link with its ends, for a write's response. */
export async function linkById(id: number, tx: Prisma.TransactionClient = prisma): Promise<PanoramaLinkDTO | null> {
  const row = await tx.panoramaLink.findUnique({ where: { id }, include: LINK_INCLUDE })
  return row ? toDTO(row) : null
}
