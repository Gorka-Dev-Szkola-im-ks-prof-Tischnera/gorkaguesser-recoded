/**
 * The walk through the school as a graph: the arrows each 360 draws, the
 * shortest way between two of them, and the search that turns "sala 12" or
 * "wc" into a place to walk to.
 *
 * Pure and client safe. The page builds the graph once from `/api/lern-map`
 * (stored links plus the server's wall-aware fallback arrows), and everything
 * else here is a function of it, so a step or a reroute never waits on the
 * network. `scripts`-style checks can import it directly.
 *
 * ── Arrows ──────────────────────────────────────────────────────────────────
 * A 360 with at least one stored link to a visible 360 draws those links
 * (lib/panoramaLinkTypes.ts linkArrowsFrom: a two-way row is drawn at both
 * ends, a one-way row only at its `fromId`), plus the way back into any
 * neighbour that has no link yet. A 360 with none draws the automatic arrows
 * the server sent. Automatic arrows are marked `auto` and never point through
 * a wall. The route planner walks the same arrows, so a route never asks for
 * a step the viewer cannot show.
 *
 * ── Cost ────────────────────────────────────────────────────────────────────
 * Plan distance in pixels (25 px = 1 m), plus a small charge per step so two
 * short hops do not beat one straight one by a rounding error, plus a flight
 * of stairs per floor, which is slower than the same distance on the flat and
 * is what a person asking the way would rather avoid.
 */
import { LEGEND_LABELS, floorPlanMeta } from '@/lib/floorPlanMeta'
import type { RoomKind } from '@/lib/floorPlanTypes'
import {
  NEIGHBOUR_NEAR_PX,
  ROOM_TYPE_META,
  areaContains,
  bearingBetween,
  yawForBearing,
  type ExplorePanoramaDTO,
  type MapAreaDTO,
  type RoomType,
} from '@/lib/mapAreas'
import { LINK_DEFAULT_PITCH, isStairs, linkArrowsFrom, type LinkEnd, type LinkKind } from '@/lib/panoramaLinkTypes'
import { MAP_PIXELS_PER_METER, floorLabel, type Building, type Floor } from '@/lib/constants'
import type { AutoArrowRow, WalkLinkRow } from './exploreTypes'

/* ── Arrows ──────────────────────────────────────────────────────────────── */

/** One arrow on the floor of one 360. */
export interface WalkArrow {
  /** Stable across renders: the link and its direction, or the auto target. */
  key: string
  toId: number
  toFloor: number
  kind: LinkKind
  /** Polish, never empty: "Korytarz", "Sala 12", "Schody na P2". */
  label: string
  /**
   * Where it lies in this sphere: the hand-placed yaw, else `northYaw` plus
   * the plan bearing, else null (an uncalibrated 360 with nothing placed by
   * hand; the viewer lists those instead of drawing them).
   */
  yaw: number | null
  /** Hand-placed, or a couple of steps ahead on the floor. */
  pitch: number
  manual: boolean
  /** A fallback arrow, not a stored link. Drawn a little quieter. */
  auto: boolean
  /** Plan bearing to the target, radians clockwise from map-up. */
  bearing: number
  /** Plan pixels, horizontal only. */
  distance: number
}

export type WalkGraph = ReadonlyMap<number, readonly WalkArrow[]>

function endOf(p: ExplorePanoramaDTO): LinkEnd {
  return { id: p.id, name: p.name, floor: p.floor, x: p.x, y: p.y, northYaw: p.northYaw, imageUrl: p.imageUrl }
}

/** The arrows of every visible 360, sorted clockwise by plan bearing. */
export function buildWalkGraph(
  panoramas: readonly ExplorePanoramaDTO[],
  links: readonly WalkLinkRow[],
  auto: Readonly<Record<string, readonly AutoArrowRow[]>>,
): Map<number, WalkArrow[]> {
  const byId = new Map(panoramas.map((p) => [p.id, p]))
  const ends = new Map(panoramas.map((p) => [p.id, endOf(p)]))
  const touching = new Map<number, WalkLinkRow[]>()
  const touch = (id: number, l: WalkLinkRow) => {
    const list = touching.get(id)
    if (list) list.push(l)
    else touching.set(id, [l])
  }
  for (const l of links) {
    if (!byId.has(l.fromId) || !byId.has(l.toId)) continue
    touch(l.fromId, l)
    if (l.bidirectional && l.toId !== l.fromId) touch(l.toId, l)
  }

  const graph = new Map<number, WalkArrow[]>()
  for (const p of panoramas) {
    const stored: WalkArrow[] = linkArrowsFrom(endOf(p), touching.get(p.id) ?? [], ends).map((a) => ({
      key: `l${a.linkId}${a.reverse ? 'b' : 'f'}`,
      toId: a.toId,
      toFloor: a.toFloor,
      kind: a.kind,
      label: a.label,
      yaw: a.yaw,
      pitch: a.pitch ?? LINK_DEFAULT_PITCH,
      manual: a.manual,
      auto: false,
      bearing: a.bearing,
      distance: a.distance,
    }))

    // Next to stored links only the way back into an unlinked neighbour,
    // and the stairs that keep two floors joined (`bridge`).
    const rows = (auto[String(p.id)] ?? []).filter((r) => stored.length === 0 || r.back === true || r.bridge === true)
    const arrows: WalkArrow[] = [
      ...stored,
      ...rows.flatMap((r) => {
        const t = byId.get(r.toId)
        if (!t || t.id === p.id) return []
        const bearing = bearingBetween(p, t)
        return [{
          key: `a${t.id}`,
          toId: t.id,
          toFloor: t.floor,
          kind: r.kind,
          label: r.label.trim() || t.name,
          yaw: p.northYaw !== null ? yawForBearing(p.northYaw, bearing) : null,
          pitch: LINK_DEFAULT_PITCH,
          manual: false,
          auto: true,
          bearing,
          distance: Math.hypot(t.x - p.x, t.y - p.y),
        }]
      }),
    ]

    // A pair stored once each way would draw twice, and a back arrow can
    // repeat a stored one; the first row wins, stored before automatic.
    const seen = new Set<number>()
    const unique = arrows.filter((a) => (seen.has(a.toId) ? false : (seen.add(a.toId), true)))
    unique.sort((a, b) => a.bearing - b.bearing || a.toId - b.toId)
    graph.set(p.id, unique)
  }
  return graph
}

/** The arrow at `from` that leads to `to`, if there is one. */
export function arrowTo(graph: WalkGraph, from: number, to: number): WalkArrow | null {
  return graph.get(from)?.find((a) => a.toId === to) ?? null
}

/** Whole metres for a label, never 0. */
export function metres(px: number): number {
  return Math.max(1, Math.round(px / MAP_PIXELS_PER_METER))
}

/* ── Shortest path ───────────────────────────────────────────────────────── */

/** A flight of stairs costs this much on top of its plan distance, per floor (12 m). */
export const STAIRS_COST_PX = 300
/** Every step costs a little, so the planner prefers fewer, longer steps (1.2 m). */
export const STEP_COST_PX = 30

export function stepCost(arrow: WalkArrow, fromFloor: number): number {
  const floors = Math.abs(arrow.toFloor - fromFloor)
  const stairs = isStairs(arrow.kind) || floors > 0 ? STAIRS_COST_PX * Math.max(1, floors) : 0
  return arrow.distance + stairs + STEP_COST_PX
}

export interface ShortestPaths {
  from: number
  dist: Map<number, number>
  prev: Map<number, number>
}

/**
 * Dijkstra from one 360 over the arrows. A plain array scan for the next
 * node: a school has a couple of hundred 360s at most, where a heap would only
 * add code.
 */
export function shortestFrom(graph: WalkGraph, floors: ReadonlyMap<number, number>, from: number): ShortestPaths {
  const dist = new Map<number, number>([[from, 0]])
  const prev = new Map<number, number>()
  const done = new Set<number>()
  const open = new Set<number>([from])
  while (open.size > 0) {
    let u = -1
    let best = Infinity
    for (const id of open) {
      const d = dist.get(id) ?? Infinity
      if (d < best) {
        best = d
        u = id
      }
    }
    open.delete(u)
    done.add(u)
    const fromFloor = floors.get(u) ?? 0
    for (const a of graph.get(u) ?? []) {
      if (done.has(a.toId)) continue
      const alt = best + stepCost(a, fromFloor)
      if (alt < (dist.get(a.toId) ?? Infinity)) {
        dist.set(a.toId, alt)
        prev.set(a.toId, u)
        open.add(a.toId)
      }
    }
  }
  return { from, dist, prev }
}

/** The 360s from `from` to `to`, both included, or null when `to` cannot be reached. */
export function pathTo(paths: ShortestPaths, to: number): number[] | null {
  if (!paths.dist.has(to)) return null
  const out = [to]
  let at = to
  while (at !== paths.from) {
    const p = paths.prev.get(at)
    if (p === undefined) return null
    out.push(p)
    at = p
  }
  return out.reverse()
}

/* ── Places to walk to ───────────────────────────────────────────────────── */

/** Lowercased, without Polish diacritics, single-spaced: "Stołówka" finds "STOLOWKA". */
export function normText(s: string): string {
  return s
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** A spot a route can end at. */
export interface PlaceTarget {
  name: string
  building: string
  floor: number
  x: number
  y: number
  /** The 360 that shows it, when that is known for sure (an area's linked 360, or a 360 picked by name). */
  panoramaId: number | null
  /** The room's footprint, so a 360 standing inside it counts as arriving. */
  area: MapAreaDTO | null
}

export type PlaceHitKind = 'area' | 'panorama' | 'room' | 'nearest'

/** One row of the "Jak dojść do sali…" results. */
export interface PlaceHit {
  key: string
  kind: PlaceHitKind
  label: string
  /** The second line: what it is and where. */
  detail: string
  /** One spot, or for "nearest" every spot of that kind; the route takes the cheapest. */
  targets: PlaceTarget[]
  areaId: number | null
  panoramaId: number | null
}

/**
 * "Where is the nearest…" kinds. Each gathers the described areas of some
 * room types and the traced plan rooms of some kinds, and a route to it goes
 * to whichever is cheapest to reach from where you stand.
 */
const NEAREST: ReadonlyArray<{ id: string; label: string; words: string[]; areaTypes: RoomType[]; planKinds: RoomKind[] }> = [
  { id: 'wc', label: 'Najbliższa toaleta', words: ['toaleta', 'toalety', 'wc', 'łazienka', 'ubikacja', 'kibel'], areaTypes: ['toilet'], planKinds: ['wc'] },
  { id: 'stairs', label: 'Najbliższe schody', words: ['schody', 'klatka schodowa', 'piętro'], areaTypes: ['stairs'], planKinds: ['klatka'] },
  { id: 'lift', label: 'Najbliższa winda', words: ['winda'], areaTypes: ['lift'], planKinds: [] },
  { id: 'library', label: 'Biblioteka', words: ['biblioteka', 'książki'], areaTypes: ['library'], planKinds: [] },
  { id: 'canteen', label: 'Stołówka', words: ['stołówka', 'obiad', 'jedzenie'], areaTypes: ['canteen'], planKinds: [] },
  { id: 'gym', label: 'Sala gimnastyczna', words: ['sala gimnastyczna', 'wf', 'wuef', 'sport'], areaTypes: ['gym'], planKinds: [] },
  { id: 'office', label: 'Sekretariat', words: ['sekretariat', 'gabinet', 'dyrektor', 'pedagog'], areaTypes: ['office'], planKinds: [] },
  { id: 'outside', label: 'Wyjście', words: ['wyjście', 'wejście', 'na zewnątrz', 'dziedziniec'], areaTypes: ['outside'], planKinds: [] },
]

export interface SearchContext {
  areas: readonly MapAreaDTO[]
  panoramas: readonly ExplorePanoramaDTO[]
  /** What the plan calls the room a 360 stands in, if anything. */
  placeName?: (p: ExplorePanoramaDTO) => string | null
}

const fl = (building: string, floor: number) => floorLabel(building as Building, floor as Floor)

/** "2 miejsca", "5 miejsc", "22 miejsca". */
function placesCount(n: number): string {
  const tens = n % 100
  const ones = n % 10
  const few = ones >= 2 && ones <= 4 && !(tens >= 12 && tens <= 14)
  return `${n} ${n === 1 ? 'miejsce' : few ? 'miejsca' : 'miejsc'}`
}

/**
 * Places matching a query, best first, at most `limit`. Every word of the
 * query must appear (in any order) in the name, the description or the kind.
 * Client side: everything is already in memory, so typing costs no request.
 */
export function searchPlaces(query: string, ctx: SearchContext, limit = 8): PlaceHit[] {
  const q = normText(query)
  if (q.length < 2) return []
  const words = q.split(' ')
  const rank = (name: string, rest: string): number | null => {
    const n = normText(name)
    if (n.startsWith(q)) return 0
    if (n.includes(q)) return 1
    if (words.every((w) => n.includes(w))) return 2
    const hay = `${n} ${normText(rest)}`
    return words.every((w) => hay.includes(w)) ? 3 : null
  }

  const scored: Array<{ hit: PlaceHit; score: number }> = []

  for (const a of ctx.areas) {
    const meta = ROOM_TYPE_META[a.roomType] ?? ROOM_TYPE_META.other
    const score = rank(a.name, `${a.description} ${meta.label}`)
    if (score === null) continue
    scored.push({
      score,
      hit: {
        key: `area-${a.id}`,
        kind: 'area',
        label: a.name,
        detail: `${meta.label} · ${fl(a.building, a.floor)}`,
        targets: [{ name: a.name, building: a.building, floor: a.floor, x: a.x, y: a.y, panoramaId: a.panoramaId, area: a }],
        areaId: a.id,
        panoramaId: null,
      },
    })
  }

  for (const p of ctx.panoramas) {
    const place = ctx.placeName?.(p) ?? null
    const score = rank(place ?? p.name, `${p.name} ${p.description}`)
    if (score === null) continue
    const label = place ? `${place} (${p.name})` : p.name
    scored.push({
      score: score + 0.5,
      hit: {
        key: `pano-${p.id}`,
        kind: 'panorama',
        label,
        detail: `Widok 360 · ${fl(p.building, p.floor)}`,
        targets: [{ name: place ?? p.name, building: p.building, floor: p.floor, x: p.x, y: p.y, panoramaId: p.id, area: null }],
        areaId: null,
        panoramaId: p.id,
      },
    })
  }

  // Rooms the traced plan names ("Sala 12"), on floors somebody can stand on.
  const standable = new Map<string, Set<number>>()
  for (const p of ctx.panoramas) {
    const set = standable.get(p.building) ?? new Set<number>()
    set.add(p.floor)
    standable.set(p.building, set)
  }
  const planRooms: Array<{ building: string; floor: number; kind: RoomKind; name: string; named: boolean; x: number; y: number }> = []
  for (const [building, floors] of standable) {
    for (const floor of floors) {
      const meta = floorPlanMeta(building as Building, floor)
      for (const r of meta?.rooms ?? []) {
        planRooms.push({ building, floor, kind: r.kind, name: r.name, named: r.named, x: r.anchor[0], y: r.anchor[1] })
      }
    }
  }
  for (const r of planRooms) {
    if (!r.named) continue
    const score = rank(r.name, LEGEND_LABELS[r.kind])
    if (score === null) continue
    scored.push({
      score: score + 0.25,
      hit: {
        key: `room-${r.building}-${r.floor}-${r.x}-${r.y}`,
        kind: 'room',
        label: r.name,
        detail: `${LEGEND_LABELS[r.kind]} · ${fl(r.building, r.floor)}`,
        targets: [{ name: r.name, building: r.building, floor: r.floor, x: r.x, y: r.y, panoramaId: null, area: null }],
        areaId: null,
        panoramaId: null,
      },
    })
  }

  for (const g of NEAREST) {
    const score = rank(g.label, g.words.join(' '))
    if (score === null) continue
    const targets: PlaceTarget[] = [
      ...ctx.areas
        .filter((a) => g.areaTypes.includes(a.roomType))
        .map((a) => ({ name: a.name, building: a.building, floor: a.floor, x: a.x, y: a.y, panoramaId: a.panoramaId, area: a })),
      ...planRooms
        .filter((r) => g.planKinds.includes(r.kind))
        .map((r) => ({ name: r.name, building: r.building, floor: r.floor, x: r.x, y: r.y, panoramaId: null, area: null })),
    ]
    if (targets.length === 0) continue
    scored.push({
      // A kind beats a single room only when it is what was typed.
      score: score - 0.5,
      hit: {
        key: `near-${g.id}`,
        kind: 'nearest',
        label: g.label,
        detail: targets.length === 1 ? fl(targets[0].building, targets[0].floor) : `${placesCount(targets.length)} · wybiorę najbliższe`,
        targets,
        areaId: null,
        panoramaId: null,
      },
    })
  }

  return scored
    .sort((a, b) => a.score - b.score || a.hit.label.localeCompare(b.hit.label, 'pl'))
    .slice(0, limit)
    .map((s) => s.hit)
}

/* ── Routes ──────────────────────────────────────────────────────────────── */

/** How far from a 360 the place itself may be and still count as "there" (18 m). */
const ARRIVE_REACH_PX = NEIGHBOUR_NEAR_PX

/**
 * The 360s a place can be reached at, with what is still left to walk from
 * each: the one linked to it, any standing inside it, else the nearest few on
 * its floor within reach. The walk left over is charged double: it is the
 * part without arrows, so one more guided step beats stopping short.
 */
export function arrivalsFor(target: PlaceTarget, panoramas: readonly ExplorePanoramaDTO[]): Array<{ id: number; extra: number }> {
  if (target.panoramaId !== null && panoramas.some((p) => p.id === target.panoramaId)) {
    return [{ id: target.panoramaId, extra: 0 }]
  }
  const near = panoramas
    .filter((p) => p.building === target.building && p.floor === target.floor)
    .map((p) => {
      const d = Math.hypot(p.x - target.x, p.y - target.y)
      // Standing inside the room is arriving, wherever in it.
      const inside = target.area ? areaContains(target.area, p.x, p.y) : false
      return { id: p.id, extra: inside ? 0 : d * 2, d }
    })
    .filter((c) => c.d <= ARRIVE_REACH_PX)
    .sort((a, b) => a.extra - b.extra)
  return near.slice(0, 3).map(({ id, extra }) => ({ id, extra }))
}

export interface PlannedRoute {
  /** 360 ids, from where you stand to where you arrive, both included. */
  path: number[]
  target: PlaceTarget
  /** Plan pixels walked, stairs counted by their horizontal run only. */
  distance: number
}

/**
 * The cheapest route from `fromId` to any of the hit's places, or null when
 * none can be reached over the arrows (no link yet between two parts of the
 * building). A path of one id means you are already there.
 */
export function planRoute(
  graph: WalkGraph,
  panoramas: readonly ExplorePanoramaDTO[],
  fromId: number,
  targets: readonly PlaceTarget[],
): PlannedRoute | null {
  const floors = new Map(panoramas.map((p) => [p.id, p.floor]))
  const paths = shortestFrom(graph, floors, fromId)
  let best: { id: number; cost: number; target: PlaceTarget } | null = null
  for (const t of targets) {
    for (const c of arrivalsFor(t, panoramas)) {
      const d = paths.dist.get(c.id)
      if (d === undefined) continue
      const cost = d + c.extra
      if (!best || cost < best.cost) best = { id: c.id, cost, target: t }
    }
  }
  if (!best) return null
  const path = pathTo(paths, best.id)
  if (!path) return null
  let distance = 0
  for (let i = 1; i < path.length; i++) distance += arrowTo(graph, path[i - 1], path[i])?.distance ?? 0
  return { path, target: best.target, distance }
}

/** Plan bearing from a 360 to the place, or null when it stands on top of it. */
export function bearingToTarget(from: { x: number; y: number }, target: { x: number; y: number }): number | null {
  return Math.hypot(target.x - from.x, target.y - from.y) > 30 ? bearingBetween(from, target) : null
}

/**
 * Where a route starts when nobody is standing anywhere yet: a 360 that says
 * it is the entrance or the hall, lowest floor first, else the lowest one.
 */
export function defaultStart(
  panoramas: readonly ExplorePanoramaDTO[],
  placeName?: (p: ExplorePanoramaDTO) => string | null,
): ExplorePanoramaDTO | null {
  const entrance = /\b(wejscie|wejsciu|hol|holl|portiernia|szatnia|szatnie)\b/
  const sorted = [...panoramas].sort((a, b) => a.floor - b.floor || a.id - b.id)
  return (
    sorted.find((p) => entrance.test(normText(`${p.name} ${p.description} ${placeName?.(p) ?? ''}`))) ??
    sorted[0] ??
    null
  )
}
