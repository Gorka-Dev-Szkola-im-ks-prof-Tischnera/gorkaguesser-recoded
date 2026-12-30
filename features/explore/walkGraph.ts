/**
 * The walk through the school as a graph: the arrows each 360 draws and the
 * shortest way between two of them. The places to walk to are in places.ts.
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
import { NEIGHBOUR_NEAR_PX, areaContains, bearingBetween, yawForBearing, type ExplorePanoramaDTO } from '@/lib/mapAreas'
import { LINK_DEFAULT_PITCH, isStairs, linkArrowsFrom, type LinkEnd, type LinkKind } from '@/lib/panoramaLinkTypes'
import { MAP_PIXELS_PER_METER } from '@/lib/constants'
import type { AutoArrowRow, WalkLinkRow } from './exploreTypes'
import { normText, type PlaceTarget } from './places'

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

/** The cheapest route to any of a few places, or null when none can be reached. */
export type FindWay = (targets: readonly PlaceTarget[]) => PlannedRoute | null

/**
 * The ways from one 360, worked out once: a list of rooms asks for each of
 * them. Null means that no arrows lead there (no link yet between two parts of
 * the building). A path of one id means you are already there.
 */
export function waysFrom(graph: WalkGraph, panoramas: readonly ExplorePanoramaDTO[], fromId: number): FindWay {
  const floors = new Map(panoramas.map((p) => [p.id, p.floor]))
  const paths = shortestFrom(graph, floors, fromId)
  return (targets) => {
    let best: { id: number; cost: number; target: PlaceTarget } | null = null
    for (const t of targets) {
      for (const c of arrivalsFor(t, panoramas)) {
        const d = paths.dist.get(c.id)
        if (d === undefined) continue
        const cost = d + c.extra
        if (!best || cost < best.cost) best = { id: c.id, cost, target: t }
      }
    }
    const path = best && pathTo(paths, best.id)
    if (!best || !path) return null
    let distance = 0
    for (let i = 1; i < path.length; i++) distance += arrowTo(graph, path[i - 1], path[i])?.distance ?? 0
    return { path, target: best.target, distance }
  }
}

/** Plan bearing from a 360 to the place, or null when it stands on top of it. */
export function bearingToTarget(from: { x: number; y: number }, target: { x: number; y: number }): number | null {
  return Math.hypot(target.x - from.x, target.y - from.y) > 30 ? bearingBetween(from, target) : null
}

/**
 * Where a visit starts when nobody is standing anywhere yet: a 360 that says it is the entrance or the hall, lowest floor first, else the
 * lowest one. One without a way on is no start, because no route could begin there.
 */
export function defaultStart(panoramas: readonly ExplorePanoramaDTO[], graph: WalkGraph, placeName: (p: ExplorePanoramaDTO) => string | null): ExplorePanoramaDTO | null {
  const entrance = /\b(wejscie|wejsciu|hol|holl|portiernia|szatnia|szatnie)\b/
  const sorted = [...panoramas].sort((a, b) => a.floor - b.floor || a.id - b.id)
  const open = sorted.filter((p) => graph.get(p.id)?.length)
  const from = open.length ? open : sorted
  return from.find((p) => entrance.test(normText(`${p.name} ${p.description} ${placeName(p) ?? ''}`))) ?? from[0] ?? null
}
