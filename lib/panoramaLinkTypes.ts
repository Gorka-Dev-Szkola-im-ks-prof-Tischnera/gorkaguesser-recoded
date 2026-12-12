/**
 * Walk links between 360s in Eksploruj: the shapes and the closed vocabulary.
 *
 * Client safe: no Prisma, no floor-plan geometry. The server half (queries,
 * the wall rule, the suggestion generator, the fallback arrows) lives in
 * lib/panoramaLinks.ts, which imports the 100 KB plan data.
 *
 * ── One row, two arrows ─────────────────────────────────────────────────────
 * A `PanoramaLink` row goes from `fromId` to `toId`. When `bidirectional` is
 * set (the default) it is also the way back, drawn inside `toId` with
 * `labelBack`, `yawBack` and `pitchBack`, and a stairs kind flips (up becomes
 * down). `linkArrowsFrom` expands rows into the arrows one panorama draws.
 *
 * ── Angles ──────────────────────────────────────────────────────────────────
 * `yaw`/`pitch` are photo-sphere-viewer radians inside the panorama the arrow
 * is drawn in. Null means "not placed by hand": the arrow then sits at
 * `northYaw + bearing` (lib/mapAreas.ts yawForBearing) on the floor, and a
 * panorama without `northYaw` has no direction to put it in.
 */

export const LINK_KINDS = ['walk', 'stairs_up', 'stairs_down', 'door'] as const
export type LinkKind = (typeof LINK_KINDS)[number]

export function isLinkKind(value: unknown): value is LinkKind {
  return typeof value === 'string' && (LINK_KINDS as readonly string[]).includes(value)
}

/** Polish names for the admin tool. */
export const LINK_KIND_LABELS: Record<LinkKind, string> = {
  walk: 'Przejście',
  door: 'Drzwi',
  stairs_up: 'Schody w górę',
  stairs_down: 'Schody w dół',
}

/** Kinds that stay on one floor and must not cross a wall on the plan. */
export const SAME_FLOOR_KINDS: readonly LinkKind[] = ['walk', 'door']

export function isStairs(kind: LinkKind): boolean {
  return kind === 'stairs_up' || kind === 'stairs_down'
}

/** The kind of the way back: up and down swap, the rest stay. */
export function reverseKind(kind: LinkKind): LinkKind {
  if (kind === 'stairs_up') return 'stairs_down'
  if (kind === 'stairs_down') return 'stairs_up'
  return kind
}

/** Longest label under an arrow. "Schody na P2" is 12; a room name rarely passes 24. */
export const LINK_LABEL_MAX = 40
/** Why a link through a wall was kept. Short: it is a note, not a report. */
export const FORCE_REASON_MIN = 3
export const FORCE_REASON_MAX = 200

/**
 * Pitch an arrow without a hand-placed position is drawn at: on the floor a
 * couple of steps ahead. The hotspot editor and the walk view share it.
 */
export const LINK_DEFAULT_PITCH = -0.45

/** Walk suggestions per panorama: enough for a junction, few enough to tell apart. */
export const SUGGEST_PER_PANORAMA = 4

/** Coordinates below this on both axes mean "not placed on the plan yet" (0,0 and the seed's 0.5,0.5). */
export const UNPLACED_MAX = 1

export function isPlaced(p: { x: number; y: number }): boolean {
  return !(p.x <= UNPLACED_MAX && p.y <= UNPLACED_MAX)
}

/** A panorama as the admin tool draws it. */
export interface LinkPanoramaDTO {
  id: number
  name: string
  building: string
  floor: number
  x: number
  y: number
  isActive: boolean
  showInExplore: boolean
  /** Radians of yaw that look at map-up, or null when uncalibrated. */
  northYaw: number | null
  imageUrl: string
  placed: boolean
  /** Its point lies inside a wall body: every straight line out of it crosses a wall. */
  inWall: boolean
}

/** One stored link, as the admin API returns it. */
export interface PanoramaLinkDTO {
  id: number
  fromId: number
  toId: number
  kind: LinkKind
  label: string
  labelBack: string
  yaw: number | null
  pitch: number | null
  yawBack: number | null
  pitchBack: number | null
  bidirectional: boolean
  /** Set when an admin kept a walk or door link through a wall on purpose. */
  forceReason: string | null
  /** Live check against today's plan: does the straight line cross a wall? */
  crossesWall: boolean
  /** Plan pixels between the two points (25 px = 1 m). Horizontal only for stairs. */
  distance: number
  createdById: number | null
  createdAt: string
  updatedAt: string
}

/**
 * One arrow inside one panorama: a link seen from one of its ends. This is
 * what the walk view draws.
 */
export interface LinkArrowDTO {
  linkId: number
  /** True when this is the way back of a bidirectional link (drawn in its `toId`). */
  reverse: boolean
  /** The panorama the arrow leads to. */
  toId: number
  toName: string
  toFloor: number
  toImageUrl: string
  kind: LinkKind
  /** Polish text under the arrow. Never empty: falls back to the target's name. */
  label: string
  /**
   * Where the arrow sits: the hand-placed yaw when there is one, otherwise
   * `northYaw + bearing`, or null when neither is known (uncalibrated
   * panorama, no manual position).
   */
  yaw: number | null
  /** Hand-placed pitch, or null for the default spot on the floor. */
  pitch: number | null
  /** Whether yaw/pitch came from the hotspot editor. */
  manual: boolean
  /** Plan bearing to the target, radians clockwise from map-up. */
  bearing: number
  /** Plan pixels to the target. */
  distance: number
}

/** A link the generator proposes; nothing is stored until an admin accepts it. */
export interface LinkSuggestionDTO {
  fromId: number
  toId: number
  kind: LinkKind
  label: string
  labelBack: string
  distance: number
  /** `nearest`: walk to a near neighbour in clear line. `stairs`: both ends stand at the same stairwell. */
  source: 'nearest' | 'stairs'
}

/** The generator's dry run. */
export interface LinkSuggestionReport {
  suggestions: LinkSuggestionDTO[]
  /** Pairs within reach whose straight line crosses a wall: never suggested. */
  rejected: Array<{ fromId: number; toId: number; distance: number }>
  stats: {
    /** Panoramas the run looked at (placed, in scope). */
    panoramas: number
    suggested: number
    walk: number
    stairs: number
    /** Unique pairs within reach rejected by the wall rule. */
    rejectedWall: number
    /** Of the old automatic arrows (nearest by distance, no wall test), how many went through a wall. */
    oldArrowsThroughWalls: number
    oldArrows: number
    /** Pairs skipped because a link between them already exists. */
    skippedExisting: number
  }
  warnings: {
    /** Still at the 0,0 or 0.5,0.5 placeholder. */
    unplaced: number[]
    /** Standing in a wall on the plan: move it a little. */
    inWall: number[]
  }
}

/** Counts for the "no links yet" badge. */
export interface LinkCoverage {
  /** Placed panoramas in scope with no link at either end, per floor. */
  unlinkedByFloor: Record<number, number>
  unlinkedIds: number[]
  total: number
  /**
   * Neighbouring floors that both have panoramas in scope but no stored
   * stairs link between them, as [lower, upper]. A route between them leans
   * on the generated stairs arrows alone; the tool warns about each.
   */
  stairsGaps: Array<[number, number]>
}

/** Placed panoramas in scope with no link at either end. Pure: the tool counts on the client too. */
export function linkCoverage(
  panoramas: Array<Pick<LinkPanoramaDTO, 'id' | 'floor' | 'placed'>>,
  links: Array<Pick<PanoramaLinkDTO, 'fromId' | 'toId' | 'kind'>>,
): LinkCoverage {
  const linked = new Set<number>()
  for (const l of links) {
    linked.add(l.fromId)
    linked.add(l.toId)
  }
  const unlinkedByFloor: Record<number, number> = {}
  const unlinkedIds: number[] = []
  const floors = new Set<number>()
  const floorOf = new Map<number, number>()
  for (const p of panoramas) {
    floorOf.set(p.id, p.floor)
    if (!p.placed) continue
    floors.add(p.floor)
    if (linked.has(p.id)) continue
    unlinkedIds.push(p.id)
    unlinkedByFloor[p.floor] = (unlinkedByFloor[p.floor] ?? 0) + 1
  }
  // Which neighbouring floors a stored stairs link joins (both ends in scope).
  const joined = new Set<number>()
  for (const l of links) {
    if (!isStairs(l.kind)) continue
    const a = floorOf.get(l.fromId)
    const b = floorOf.get(l.toId)
    if (a === undefined || b === undefined || Math.abs(a - b) !== 1) continue
    joined.add(Math.min(a, b))
  }
  const stairsGaps: Array<[number, number]> = []
  for (const f of [...floors].sort((x, y) => x - y)) {
    if (floors.has(f + 1) && !joined.has(f)) stairsGaps.push([f, f + 1])
  }
  return { unlinkedByFloor, unlinkedIds, total: unlinkedIds.length, stairsGaps }
}

/** A stored link that no longer passes the plan rules (one end was moved). */
export interface BrokenLinkDTO {
  id: number
  /** The other end, for the warning. */
  otherId: number
  otherName: string
  /** Why, in Polish (the validation message). */
  message: string
}

/** The plan bearing from one point to another, radians clockwise from map-up (y grows down). */
export function planBearing(from: { x: number; y: number }, to: { x: number; y: number }): number {
  const r = Math.atan2(to.x - from.x, -(to.y - from.y)) % (Math.PI * 2)
  return r < 0 ? r + Math.PI * 2 : r
}

/** A link's endpoints as `linkArrowsFrom` needs them. */
export interface LinkEnd {
  id: number
  name: string
  floor: number
  x: number
  y: number
  northYaw: number | null
  imageUrl: string
}

type ArrowSource = Pick<
  PanoramaLinkDTO,
  'id' | 'fromId' | 'toId' | 'kind' | 'label' | 'labelBack' | 'yaw' | 'pitch' | 'yawBack' | 'pitchBack' | 'bidirectional'
>

/**
 * The arrows panorama `here` draws, from the links touching it. Pure, so the
 * admin preview and the walk view expand rows the same way.
 */
export function linkArrowsFrom(here: LinkEnd, links: ArrowSource[], ends: Map<number, LinkEnd>): LinkArrowDTO[] {
  const out: LinkArrowDTO[] = []
  for (const l of links) {
    const forward = l.fromId === here.id
    const back = l.bidirectional && l.toId === here.id
    if (!forward && !back) continue
    const target = ends.get(forward ? l.toId : l.fromId)
    if (!target) continue
    const manualYaw = forward ? l.yaw : l.yawBack
    const manualPitch = forward ? l.pitch : l.pitchBack
    const bearing = planBearing(here, target)
    const computed = here.northYaw !== null ? normalize(here.northYaw + bearing) : null
    const text = (forward ? l.label : l.labelBack).trim()
    out.push({
      linkId: l.id,
      reverse: !forward,
      toId: target.id,
      toName: target.name,
      toFloor: target.floor,
      toImageUrl: target.imageUrl,
      kind: forward ? l.kind : reverseKind(l.kind),
      label: text || target.name,
      yaw: manualYaw ?? computed,
      pitch: manualPitch,
      manual: manualYaw !== null,
      bearing,
      distance: Math.hypot(target.x - here.x, target.y - here.y),
    })
  }
  return out
}

function normalize(rad: number): number {
  const r = rad % (Math.PI * 2)
  return r < 0 ? r + Math.PI * 2 : r
}
