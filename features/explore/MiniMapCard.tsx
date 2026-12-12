'use client'

import './explore.css'

import ViewCone from '@/features/explore/ViewCone'
import type { CameraStore } from '@/features/explore/cameraStore'
import type { PlanRoute } from '@/features/explore/AreaMap'
import { routeRuns } from '@/features/explore/routeRuns'
import { floorPlanImageSrc } from '@/lib/floorPlanMeta'
import { MAP_SIZE_PX, floorLabel, type Building, type Floor } from '@/lib/constants'
import type { ExplorePanoramaDTO } from '@/lib/mapAreas'

/**
 * The plan in the corner of the 360, on a phone, where the real one would
 * cover the sphere: about 25 m of the floor around where you stand, the 360s
 * on it, the route if there is one, and the cone of where you look.
 *
 * Three sizes, chosen by the page: this card; a chip, for when the corner is
 * in the way of the photo; and the full plan as a sheet, which a tap on the
 * card opens. A wide screen shows the plan beside the sphere and never this.
 */

/** Screen pixels per plan pixel: about 25 m across the card. */
const SCALE = 0.22
const W = 136
const H = 112
/** The card's middle, inside its 3 px border. */
const CX = W / 2 - 3
const CY = H / 2 - 3

interface MiniMapCardProps {
  panorama: ExplorePanoramaDTO
  panoramas: readonly ExplorePanoramaDTO[]
  camera: CameraStore
  route: PlanRoute | null
  visitedIds: ReadonlySet<number>
  collapsed: boolean
  /** Open the full plan. */
  onExpand: () => void
  onCollapse: () => void
  onRestore: () => void
}

export default function MiniMapCard({
  panorama,
  panoramas,
  camera,
  route,
  visitedIds,
  collapsed,
  onExpand,
  onCollapse,
  onRestore,
}: MiniMapCardProps) {
  const building = panorama.building as Building
  const floor = panorama.floor as Floor
  const floorName = floorLabel(building, floor)

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onRestore}
        aria-label={`Pokaż mały plan, ${floorName}`}
        className="pointer-events-auto flex min-h-11 cursor-pointer items-center gap-1.5 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.45)] lg:hidden"
      >
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
          <path d="M1 3l4.5-1.5 5 1.5L15 1.5v11.5L10.5 14.5l-5-1.5L1 14.5z M5.5 1.5v11.5 M10.5 3v11.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
        Plan · {floorName}
      </button>
    )
  }

  const src = floorPlanImageSrc(building, floor)
  const size = MAP_SIZE_PX * SCALE
  const at = (p: { x: number; y: number }) => ({
    x: CX + (p.x - panorama.x) * SCALE,
    y: CY + (p.y - panorama.y) * SCALE,
  })
  const inView = (q: { x: number; y: number }) => q.x > -8 && q.x < W + 8 && q.y > -8 && q.y < H + 8
  const here = panoramas.filter((p) => p.building === panorama.building && p.floor === panorama.floor && p.id !== panorama.id)
  const stepIndex = route ? Math.max(0, route.path.indexOf(panorama.id)) : 0
  const runs = route ? routeRuns(route.path, stepIndex, panoramas, panorama.building, panorama.floor) : []
  const goal = route?.goal && route.goal.building === panorama.building && route.goal.floor === panorama.floor
    ? at(route.goal)
    : null

  return (
    <div className="pointer-events-none flex items-start gap-1.5 lg:hidden">
      <button
        type="button"
        onClick={onExpand}
        aria-label={`Otwórz plan piętra ${floorName}`}
        className="gg-minimap"
        style={{
          backgroundImage: src ? `url(${src})` : undefined,
          backgroundSize: `${size}px ${size}px`,
          backgroundPosition: `${(CX - panorama.x * SCALE).toFixed(1)}px ${(CY - panorama.y * SCALE).toFixed(1)}px`,
        }}
      >
        <svg aria-hidden className="gg-minimap-svg" width={W} height={H}>
          {runs.map((r) => {
            const pts = r.stops.map((p) => { const q = at(p); return `${q.x.toFixed(1)},${q.y.toFixed(1)}` }).join(' ')
            return (
              <g key={r.key}>
                <polyline points={pts} className="gg-route-line-under" style={{ strokeWidth: 6 }} />
                <polyline points={pts} className="gg-route-line" style={{ strokeWidth: 3 }} data-ahead={r.ahead || undefined} />
              </g>
            )
          })}
          {here.map((p) => {
            const q = at(p)
            if (!inView(q)) return null
            const visited = visitedIds.has(p.id)
            return (
              <circle
                key={p.id}
                cx={q.x}
                cy={q.y}
                r={3.5}
                fill={visited ? '#9fdcf3' : '#1fa9e0'}
                stroke="#141118"
                strokeWidth={1.5}
              />
            )
          })}
          {goal && inView(goal) && (
            <circle cx={goal.x} cy={goal.y} r={5} fill="var(--gg-yellow, #ffd02e)" stroke="#141118" strokeWidth={2} />
          )}
        </svg>
        <ViewCone store={camera} panoramaId={panorama.id} northYaw={panorama.northYaw} left={CX} top={CY} reach={34} />
        <span aria-hidden className="gg-minimap-hint">Plan · {floorName}</span>
      </button>
      <button
        type="button"
        onClick={onCollapse}
        aria-label="Zwiń mały plan"
        className="pointer-events-auto flex h-11 w-11 flex-none cursor-pointer items-center justify-center border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.78)] font-mono text-[15px] font-bold text-white shadow-[2px_2px_0_rgb(0_0_0_/_0.45)]"
      >
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
          <path d="M3 8h10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  )
}
