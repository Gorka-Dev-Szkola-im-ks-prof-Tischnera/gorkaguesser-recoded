'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import FloorPlanCanvas, { type PlanApi, type PlanPoint, type ViewCommand } from '@/components/map/FloorPlanCanvas'
import { planName } from '@/components/redesign/map/PlanParts'
import { AVAILABLE_BUILDINGS, type Building, type Floor } from '@/lib/constants'
import { areaContains, placeAt, type ExplorePanoramaDTO } from '@/lib/mapAreas'
import { Me } from './Me'
import { routeDots, routeExits } from './planMarks'
import { placeLook, type Place } from './places'
import type { SchoolWalk } from './useSchoolWalk'

/** A tap this near a mark, in screen pixels, means the mark. */
const REACH = 26
/** A dot this near a mark would lie under it. */
const UNDER = 15
/** A room's name shows once the room is this wide on the screen. */
const NAME_PX = 58

/** How wide the thing under a mark is on the plan. A pin has no width, so its name waits for the closest zoom. */
function widthOf({ targets: [t] }: Place): number {
  if (!t.area || t.area.shape === 'pin') return 26
  return t.area.shape === 'rect' ? Math.min(t.area.width, t.area.height * 2) : t.area.radius * 2
}

/**
 * The plan of one floor: its rooms, a dot for every 360 somebody can stand in, the route, and you. A tap goes to the nearest of them, because
 * they stand closer together than fingers do. For a keyboard and a screen reader everything here is in the list next to it.
 */
export function SchoolPlan({
  walk,
  places,
  picked,
  building,
  floor,
  command,
  onBuilding,
  onFloor,
  onPick,
  onStand,
  footer,
}: {
  walk: SchoolWalk
  /** what is on this floor */
  places: readonly Place[]
  picked: Place | null
  building: Building
  floor: Floor
  command: ViewCommand | null
  onBuilding: (b: Building) => void
  onFloor: (f: Floor) => void
  onPick: (p: Place) => void
  /** a 360 was tapped */
  onStand: (p: ExplorePanoramaDTO) => void
  footer?: ReactNode
}) {
  const scale = useRef(1)
  const { route, here, panoramas, areas } = walk
  const onFloorNow = (t: { building: string; floor: number }) => t.building === building && t.floor === floor

  // what is picked, and where the route goes, has a mark even when it is not one of the rooms
  const lit = [picked, route?.place].filter((p): p is Place => Boolean(p))
  const marks = places.filter((p) => p.type !== null && !lit.some((l) => l.key === p.key))
  const spots = panoramas.filter((p) => onFloorNow(p) && !route?.path.includes(p.id))

  function tap(at: PlanPoint) {
    const reach = REACH / scale.current
    const far = (p: PlanPoint) => Math.hypot(p.x - at.x, p.y - at.y)
    const near = [
      ...marks.map((place) => ({ d: far(place.targets[0]), go: () => onPick(place) })),
      ...panoramas.filter(onFloorNow).map((p) => ({ d: far(p), go: () => onStand(p) })),
    ].filter((x) => x.d <= reach).sort((a, b) => a.d - b.d)[0]
    if (near) return near.go()
    const room = placeAt({ building, floor, ...at }, areas.filter((a) => areaContains(a, at.x, at.y)))
    const place = room && places.find((p) => p.key === `area-${room.id}`)
    if (place) onPick(place)
  }

  return (
    <FloorPlanCanvas
      building={building}
      buildings={AVAILABLE_BUILDINGS}
      onBuildingChange={onBuilding}
      floor={floor}
      onFloorChange={onFloor}
      floorMarks={here && here.building === building && here.floor !== floor ? [here.floor as Floor] : []}
      floorMarkLabel=", tu jesteś"
      viewCommand={command}
      onTap={tap}
      label={`${planName(building, floor)}. Strzałki przesuwają, plus i minus przybliżają, Enter wybiera miejsce na środku.`}
      legend={false}
      labels={false}
      scaleBar={false}
      footer={footer}
      overlay={(api) => (
        <>
          <Scale k={api.k} tell={(k) => { scale.current = k }} />
          {spots.map((p) => marks.some((m) => Math.hypot(m.targets[0].x - p.x, m.targets[0].y - p.y) * api.k < UNDER) ? null : (
            <i key={p.id} aria-hidden className={`wp10-spot ${walk.visited.has(p.id) ? 'been' : ''} ${walk.nextTo.has(p.id) ? 'near' : ''}`} style={api.toScreen(p.x, p.y)} />
          ))}
          {route && routeDots(route.legs, building, floor).map((d, k) => <i key={k} aria-hidden className={`xdot ${d.done ? 'done' : ''}`} style={api.toScreen(d.x, d.y)} />)}
          {marks.map((p) => <Mark key={p.key} place={p} api={api} named={widthOf(p) * api.k >= NAME_PX} />)}
          {route && routeExits(route.legs, building, floor).map((l) => <span key={`${l.from.id}-${l.to.id}`} aria-hidden className="wp10-stairs" style={api.toScreen(l.from.x, l.from.y)}>{l.label}</span>)}
          {route && onFloorNow(route.target) && <Mark place={route.place} at={route.target} api={api} on />}
          {picked && picked.key !== route?.place.key && picked.targets.filter(onFloorNow).map((t, k) => <Mark key={k} place={picked} at={t} api={api} on />)}
          {here && onFloorNow(here) && <Me camera={walk.camera} at={here} style={api.toScreen(here.x, here.y)} />}
        </>
      )}
    />
  )
}

/** Tells the plan how many screen pixels one of its own takes, for the reach of a tap. */
function Scale({ k, tell }: { k: number; tell: (k: number) => void }) {
  useEffect(() => tell(k))
  return null
}

function Mark({ place, at = place.targets[0], api, on, named }: { place: Place; at?: PlanPoint; api: PlanApi; on?: boolean; named?: boolean }) {
  return (
    <span aria-hidden className={`xmk wp10-mk ${on ? 'on' : ''} ${named ? 'named' : ''}`} style={api.toScreen(at.x, at.y)}>
      <i className={`xk ${placeLook(place).mark}`} />
      <b>{place.name}</b>
    </span>
  )
}
