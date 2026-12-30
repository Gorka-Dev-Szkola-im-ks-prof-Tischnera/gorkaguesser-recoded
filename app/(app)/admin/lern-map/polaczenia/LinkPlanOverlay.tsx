'use client'

import type { PlanApi } from '@/components/map/FloorPlanCanvas'
import { floorLabel, type Building, type Floor } from '@/lib/constants'
import { isStairs, type LinkPanoramaDTO, type LinkSuggestionDTO, type PanoramaLinkDTO } from '@/lib/panoramaLinkTypes'
import { suggestionKey } from './linksApi'

/**
 * What the "Połączenia" tool draws on the plan, through FloorPlanCanvas's `overlay`: links as lines (stairs dashed, through a wall in red,
 * one-way with an arrowhead), ghost suggestions, and the panoramas as buttons.
 *
 * The lines are drawn in plan coordinates inside a group that carries the plan's own transform; `non-scaling-stroke` keeps their width in
 * screen pixels. The SVG takes no pointer events: only the wide invisible strokes and the buttons do, so a press on empty plan still pans.
 * Lines are for the pointer; the keyboard has the same links as buttons in "Lista" and "Propozycje".
 */

export type Selection =
  | { t: 'none' }
  | { t: 'node'; id: number }
  | { t: 'draft'; fromId: number; toId: number }
  | { t: 'link'; id: number }
  | { t: 'ghost'; key: string }

interface Props {
  api: PlanApi
  floor: number
  /** placed, in scope, on this floor */
  nodes: LinkPanoramaDTO[]
  byId: Map<number, LinkPanoramaDTO>
  /** links with at least one end on this floor */
  links: PanoramaLinkDTO[]
  linkCount: Map<number, number>
  ghosts: LinkSuggestionDTO[]
  rejected: Array<{ fromId: number; toId: number }>
  selection: Selection
  onNode: (id: number) => void
  onLink: (id: number) => void
  onGhost: (key: string) => void
  onFloor: (floor: Floor) => void
}

interface Pt {
  x: number
  y: number
}

/** Screen pixels of the invisible stroke a tap has to land on. */
const HIT = 22
/** Screen pixels a floor badge keeps from every node's centre (half a node plus half a badge). */
const BADGE_CLEAR = 46
const NS = 'non-scaling-stroke' as const

/** An arrowhead most of the way along a one-way line, pointing at `b`, `size` in plan units. */
function arrowHead(a: Pt, b: Pt, size: number): string {
  const t = 0.62
  const x = a.x + (b.x - a.x) * t
  const y = a.y + (b.y - a.y) * t
  const ang = Math.atan2(b.y - a.y, b.x - a.x)
  const p = (dx: number, dy: number) => `${x + dx * Math.cos(ang) - dy * Math.sin(ang)},${y + dx * Math.sin(ang) + dy * Math.cos(ang)}`
  return `${p(size, 0)} ${p(-size * 0.7, size * 0.75)} ${p(-size * 0.7, -size * 0.75)}`
}

export default function LinkPlanOverlay({ api, floor, nodes, byId, links, linkCount, ghosts, rejected, selection, onNode, onLink, onGhost, onFloor }: Props) {
  const { toScreen, k, size, building } = api
  const origin = toScreen(0, 0)
  const selectedNode = selection.t === 'node' ? selection.id : selection.t === 'draft' ? selection.fromId : null
  const draftTo = selection.t === 'draft' ? selection.toId : null
  const selectedLink = selection.t === 'link' ? selection.id : null
  const selectedGhost = selection.t === 'ghost' ? selection.key : null
  const showLabels = k >= 0.9
  const unit = 1 / Math.max(k, 0.0001)

  /**
   * Where the badge of a panorama on another floor sits: on its own spot, unless that is under a node of this floor (stairwells stack), then
   * pushed aside so both can be tapped. Per panorama, so every link and ghost to it meets at the same badge.
   */
  function farPoint(there: LinkPanoramaDTO): Pt {
    // A node's button lies over the badge, so one closer than this to a node cannot be tapped.
    const clearance = (pt: Pt) => nodes.reduce((m, n) => Math.min(m, Math.hypot(n.x - pt.x, n.y - pt.y) * k), Infinity)
    const spot = { x: there.x, y: there.y }
    if (clearance(spot) >= BADGE_CLEAR) return spot
    // Try a ring of spots around it, up and to the right first, and keep the first clear one (else the least crowded).
    let best = spot
    let bestClear = clearance(spot)
    for (const r of [40, 62, 84]) {
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 4 + (i * Math.PI) / 4
        const pt = { x: there.x + Math.cos(a) * r * unit, y: there.y + Math.sin(a) * r * unit }
        const c = clearance(pt)
        if (c >= BADGE_CLEAR) return pt
        if (c > bestClear) {
          best = pt
          bestClear = c
        }
      }
    }
    return best
  }

  /**
   * Plan points for a link with an end on this floor. A stairs link runs from its end here to where the other end stands on its own floor
   * (stairwells stack), and that point gets a floor badge.
   */
  function geometry(fromId: number, toId: number) {
    const a = byId.get(fromId)
    const b = byId.get(toId)
    if (!a || !b || !a.placed || !b.placed) return null
    const here = a.floor === floor ? a : b
    const there = here === a ? b : a
    if (here.floor !== floor) return null
    const cross = there.floor !== floor
    const far: Pt = cross ? farPoint(there) : { x: there.x, y: there.y }
    const from: Pt = here === a ? { x: a.x, y: a.y } : far
    const to: Pt = here === b ? { x: b.x, y: b.y } : far
    return { b, there, cross, from, to, far, line: { x1: from.x, y1: from.y, x2: to.x, y2: to.y, vectorEffect: NS } }
  }

  const lines = links.map((l) => {
    const g = geometry(l.fromId, l.toId)
    if (!g) return null
    const tone = l.crossesWall ? 'wall' : isStairs(l.kind) ? 'stairs' : l.kind === 'door' ? 'door' : 'walk'
    const on = selectedLink === l.id
    return (
      <g key={`l${l.id}`}>
        <line className="wp13-way under" {...g.line} strokeWidth={on ? 9 : 6} />
        <line className={`wp13-way ${tone} ${on ? 'on' : ''}`} {...g.line} strokeWidth={on ? 5 : l.crossesWall ? 4 : 3} />
        {!l.bidirectional && <polygon className={`wp13-point ${on ? 'on' : ''}`} points={arrowHead(g.from, g.to, 9 * unit)} strokeWidth={1.5} vectorEffect={NS} />}
        <line className="wp13-hit" {...g.line} strokeWidth={HIT} onClick={() => onLink(l.id)} />
      </g>
    )
  })

  const ghostLines = ghosts.map((s) => {
    const g = geometry(s.fromId, s.toId)
    if (!g) return null
    const key = suggestionKey(s)
    const on = selectedGhost === key
    return (
      <g key={`g${key}`}>
        <line className={`wp13-way ghost ${isStairs(s.kind) ? 'up' : ''} ${on ? 'on' : ''}`} {...g.line} strokeWidth={on ? 5 : 3} />
        <line className="wp13-hit" {...g.line} strokeWidth={HIT} onClick={() => onGhost(key)} />
      </g>
    )
  })

  const rejectedLines = rejected.map((r) => {
    const g = geometry(r.fromId, r.toId)
    return g && !g.cross && <line key={`r${r.fromId}:${r.toId}`} className="wp13-way no" {...g.line} strokeWidth={2} />
  })

  // Floor badges at the far end of stairs links and ghosts, one per panorama.
  const badges = new Map<number, { at: Pt; floor: number }>()
  for (const item of [...links, ...ghosts]) {
    const g = geometry(item.fromId, item.toId)
    if (g?.cross) badges.set(g.there.id, { at: g.far, floor: g.there.floor })
  }

  return (
    <>
      <svg className="wp13-links" width={size.w} height={size.h} aria-hidden="true">
        <g style={{ transform: `translate(${origin.left}px, ${origin.top}px) scale(${k})` }}>
          {rejectedLines}
          {lines}
          {ghostLines}
        </g>
      </svg>

      {links.filter((l) => showLabels || l.id === selectedLink).map((l) => {
        const g = geometry(l.fromId, l.toId)
        return g && !g.cross && <span key={`t${l.id}`} aria-hidden="true" className="wp13-tag line" style={toScreen((g.from.x + g.to.x) / 2, (g.from.y + g.to.y) / 2)}>{l.label || g.b.name}</span>
      })}

      {[...badges].map(([id, b]) => {
        const name = floorLabel(building as Building, b.floor as Floor)
        return <button key={`b${id}`} type="button" className="wp13-floor" style={toScreen(b.at.x, b.at.y)} aria-label={`Przejdź na piętro ${name}`} onClick={() => onFloor(b.floor as Floor)}>{name}</button>
      })}

      {nodes.map((p) => {
        const links = linkCount.get(p.id) ?? 0
        const on = p.id === selectedNode || p.id === draftTo
        return (
          <button
            key={p.id}
            type="button"
            className={`wp13-node ${links ? '' : 'alone'} ${p.isActive && p.showInExplore ? '' : 'off'} ${p.inWall ? 'wall' : ''}`}
            style={toScreen(p.x, p.y)}
            aria-pressed={on}
            aria-label={`${p.name}, połączeń: ${links}${p.inWall ? ', stoi w ścianie' : ''}`}
            title={`${p.name}, połączeń: ${links}`}
            onClick={() => onNode(p.id)}
          >
            <i />
            {(on || showLabels) && <span className="wp13-tag">{p.name}</span>}
          </button>
        )
      })}
    </>
  )
}
