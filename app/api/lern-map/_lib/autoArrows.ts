import { createHash } from 'node:crypto'
import { NEIGHBOUR_MAX_DISTANCE_PX, type ExplorePanoramaDTO, type MapAreaDTO } from '@/lib/mapAreas'
import {
  autoNeighboursAmong,
  computeSuggestions,
  defaultLabel,
  stairZones,
  suggestLinkLabel,
  type LabelArea,
} from '@/lib/panoramaLinks'
import { isStairs, reverseKind, type LinkKind } from '@/lib/panoramaLinkTypes'
import type { AutoArrowRow, WalkLinkRow } from '@/features/explore/exploreTypes'

/* ── Fallback arrows ─────────────────────────────────────────────────────── */

type AutoTable = Record<string, AutoArrowRow[]>

/** One result per process, keyed by a hash of everything it depends on. */
const autoCache = globalThis as unknown as { __ggExploreAuto?: { key: string; table: AutoTable } }

/**
 * The automatic arrows of every visible 360 that has no arrow from a stored
 * link, plus, at a 360 that has some, the `back` arrows into its unlinked
 * neighbours. Pure apart from the cache: the same inputs give the same table.
 */
export function autoArrows(panoramas: ExplorePanoramaDTO[], links: WalkLinkRow[], areas: MapAreaDTO[]): AutoTable {
  // A 360 draws a stored arrow when it is a link's `fromId`, or the `toId`
  // of a two-way link. Anything else falls back.
  const linked = new Set<number>()
  for (const l of links) {
    linked.add(l.fromId)
    if (l.bidirectional) linked.add(l.toId)
  }
  const unlinked = panoramas.filter((p) => !linked.has(p.id))

  /* Neighbouring floors that no stored stairs link joins. Hand-made walk
     links at both stairwell 360s used to switch their generated stairs pair
     off, and with no stairs row the floors fell apart: every route between
     them came back unreachable. Such a pair stays as a `bridge` arrow,
     drawn next to stored links, until somebody stores a stairs link there. */
  const floorOf = new Map(panoramas.map((p) => [p.id, p]))
  const joined = new Set<string>()
  for (const l of links) {
    if (!isStairs(l.kind)) continue
    const a = floorOf.get(l.fromId)
    const b = floorOf.get(l.toId)
    if (a && b && a.building === b.building && Math.abs(a.floor - b.floor) === 1) joined.add(`${a.building}#${Math.min(a.floor, b.floor)}`)
  }
  const floorsOf = new Map<string, Set<number>>()
  for (const p of panoramas) (floorsOf.get(p.building) ?? floorsOf.set(p.building, new Set()).get(p.building)!).add(p.floor)
  let gaps = 0
  for (const [building, floors] of floorsOf) {
    for (const f of floors) if (floors.has(f + 1) && !joined.has(`${building}#${f}`)) gaps++
  }
  if (unlinked.length === 0 && gaps === 0) return {}

  const labelAreas: LabelArea[] = areas.map((a) => ({
    building: a.building, floor: a.floor, x: a.x, y: a.y, shape: a.shape,
    width: a.width, height: a.height, radius: a.radius, name: a.name,
  }))

  const key = createHash('sha1')
    .update(JSON.stringify([
      panoramas.map((p) => [p.id, p.building, p.floor, p.x, p.y, p.name]),
      links.map((l) => [l.fromId, l.toId, l.kind, l.bidirectional]),
      labelAreas.map((a) => [a.building, a.floor, a.x, a.y, a.shape, a.width, a.height, a.radius, a.name]),
    ]))
    .digest('hex')
  const cached = autoCache.__ggExploreAuto
  if (cached?.key === key) return cached.table

  const table: AutoTable = {}
  const byId = new Map(panoramas.map((p) => [p.id, p]))
  const add = (at: number, row: AutoArrowRow) => {
    const list = (table[String(at)] ??= [])
    if (!list.some((r) => r.toId === row.toId)) list.push(row)
  }

  for (const p of unlinked) {
    // Only the panoramas within the walk's longest reach can win, so the wall
    // test (the expensive part) never runs on the far side of the building.
    const near = panoramas.filter(
      (q) => q.id === p.id || (
        q.building === p.building && q.floor === p.floor &&
        Math.hypot(q.x - p.x, q.y - p.y) <= NEIGHBOUR_MAX_DISTANCE_PX
      ),
    )
    for (const n of autoNeighboursAmong(p, near, labelAreas)) {
      const target = byId.get(n.id)
      if (!target) continue
      add(p.id, { toId: n.id, kind: 'walk', label: n.place ?? suggestLinkLabel(target, labelAreas) })
    }
  }

  // Stairs: the generator's stairwell pairs, for ends that are still
  // unlinked, and for any end where no stored stairs link joins the two
  // floors (a bridge). Stored stairs links are passed in, so a 360 someone
  // already gave stairs to that floor is not paired a second time.
  const unlinkedIds = new Set(unlinked.map((p) => p.id))
  const buildings = new Set(panoramas.map((p) => p.building))
  for (const building of buildings) {
    const report = computeSuggestions({
      panoramas: panoramas.filter((p) => p.building === building),
      links,
      areas: labelAreas,
      zones: stairZones(building),
    })
    for (const s of report.suggestions) {
      if (s.source !== 'stairs') continue
      const lo = byId.get(s.fromId)
      const hi = byId.get(s.toId)
      const gap = Boolean(lo && hi && !joined.has(`${building}#${Math.min(lo.floor, hi.floor)}`))
      if (unlinkedIds.has(s.fromId) || gap) {
        add(s.fromId, { toId: s.toId, kind: s.kind, label: s.label, ...(linked.has(s.fromId) ? { bridge: true } : {}) })
      }
      if (unlinkedIds.has(s.toId) || gap) {
        add(s.toId, {
          toId: s.fromId,
          kind: s.kind === 'stairs_up' ? 'stairs_down' : 'stairs_up',
          label: s.labelBack,
          ...(linked.has(s.toId) ? { bridge: true } : {}),
        })
      }
    }
  }

  // The way back. "Nearest per direction" is not symmetric (A's nearest to
  // the east need not have A as its nearest to the west), and a 360 with
  // stored links draws only those, so a step onto the automatic part of the
  // walk could have no step back. Every automatic arrow therefore gets its
  // reverse at the other end; at a linked 360 it is marked `back`, the one
  // kind of automatic arrow drawn next to stored links, and it goes away as
  // soon as the unlinked end gets links of its own. Same segment both ways,
  // so the wall rule still holds.
  for (const [from, rows] of Object.entries(table)) {
    const fromId = Number(from)
    const source = byId.get(fromId)
    if (!source) continue
    for (const r of [...rows]) {
      // A bridge is written at both ends above, already.
      if (r.bridge) continue
      const kind: LinkKind = reverseKind(r.kind)
      add(r.toId, {
        toId: fromId,
        kind,
        label: defaultLabel(kind, source, labelAreas),
        ...(linked.has(r.toId) ? { back: true } : {}),
      })
    }
  }

  autoCache.__ggExploreAuto = { key, table }
  return table
}
