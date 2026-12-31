'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { say } from '@/components/redesign/app/say'
import { bearingForYaw, normalizeAngle, placeAt, viewpointFor, yawForBearing, type ExplorePanoramaDTO, type PanoramaHotspotDTO } from '@/lib/mapAreas'
import { sfx } from '@/lib/redesign/sfx'
import { createCameraStore } from './cameraStore'
import type { LernMapResponse } from './exploreTypes'
import type { Place, PlaceTarget } from './places'
import { arrowTo, bearingToTarget, buildWalkGraph, defaultStart, metres, waysFrom, type WalkArrow } from './walkGraph'

/**
 * The walk itself, without its looks: what the school consists of, where you stand, where you are being led and which 360 is on the screen.
 *
 * Standing and looking are two things. A step, or a dot tapped on the plan, moves you, and distances and routes start from there. "Zobacz w
 * 360" only shows a room: closing it leaves you where you were, unless you walked on from it.
 */

/** A 360 to show, and how to face in it. */
export interface Stand {
  id: number
  yaw: number
  /** The zoom a step settles back to. */
  zoom?: number
  /** For a 360 that cannot be turned by the plan: face the label with this name. */
  lookAt: string | null
}

/** How a step was taken: the bearing walked along on the plan, and the zoom from before the lean. */
export interface WalkFrom {
  heading: number | null
  zoom: number | null
}

interface Goal {
  place: Place
  path: number[]
  target: PlaceTarget
}

/** One step of a route on the plan. */
export interface Leg {
  from: ExplorePanoramaDTO
  to: ExplorePanoramaDTO
  /** what its arrow says: "Schody na P3" */
  label: string
  /** already walked */
  done: boolean
}

/** A route being followed, as every part of the screen shows it. */
export interface RouteNow {
  place: Place
  target: PlaceTarget
  path: readonly number[]
  legs: readonly Leg[]
  /** Index in `path` of where you stand. */
  step: number
  steps: number
  arrived: boolean
  /** The arrow to take now. */
  next: WalkArrow | null
  /** Still to walk. */
  metres: number
}

const NOTHING: LernMapResponse = { areas: [], panoramas: [], tourLength: 0, links: [], auto: {} }

/** The best 360 to see a place from, and which way to look for it. */
function viewOf(target: PlaceTarget, panoramas: ExplorePanoramaDTO[]) {
  return viewpointFor(target.area ?? { ...target, shape: 'pin', width: 0, height: 0, radius: 0 }, panoramas)
}

/** The 360 covers the page, so it is a step of its own in the browser's history: the phone's back button leads back to the plan. */
function useCover(): [on: boolean, open: () => void, close: () => void] {
  const [on, setOn] = useState(false)
  const open = useRef(false)
  /** on the way back already: a second press must not leave the page */
  const leaving = useRef(false)
  const turn = useCallback((to: boolean) => {
    if (open.current && !to) sfx.play('map')
    open.current = to
    setOn(to)
  }, [])
  useEffect(() => {
    // a page loaded again in the middle of a walk starts on the plan
    if (window.history.state?.gg360) window.history.replaceState({ ...window.history.state, gg360: false }, '')
    const moved = (e: PopStateEvent) => {
      leaving.current = false
      turn(Boolean(e.state?.gg360))
    }
    window.addEventListener('popstate', moved)
    return () => window.removeEventListener('popstate', moved)
  }, [turn])
  return [
    on,
    useCallback(() => {
      if (!window.history.state?.gg360) window.history.pushState({ ...window.history.state, gg360: true }, '')
      turn(true)
    }, [turn]),
    useCallback(() => {
      if (leaving.current) return
      leaving.current = Boolean(window.history.state?.gg360)
      if (leaving.current) window.history.back()
      else turn(false)
    }, [turn]),
  ]
}

export function useSchoolWalk() {
  const [data, setData] = useState<LernMapResponse | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [stand, setStand] = useState<Stand | null>(null)
  const [peek, setPeek] = useState<Stand | null>(null)
  const [walking, cover, uncover] = useCover()
  const [goal, setGoal] = useState<Goal | null>(null)
  /** 360s stood in during this visit. In memory only: a new visit starts clean. */
  const [visited, setVisited] = useState<ReadonlySet<number>>(() => new Set())
  const [labels, setLabels] = useState<{ of: number; list: PanoramaHotspotDTO[] } | null>(null)
  /** Where the camera in the 360 points. The cone on the plan listens, and it is left there when the 360 closes. */
  const [camera] = useState(createCameraStore)
  /** The 360 the latest labels were asked for, so a slow answer for one you walked out of is dropped. */
  const labelsFor = useRef<number | null>(null)

  const { areas, panoramas } = data ?? NOTHING
  const byId = useMemo(() => new Map(panoramas.map((p) => [p.id, p])), [panoramas])
  /** Every arrow of every 360, built once per load. */
  const graph = useMemo(() => buildWalkGraph(panoramas, data?.links ?? [], data?.auto ?? {}), [panoramas, data])
  const roomOf = useCallback((p: ExplorePanoramaDTO) => placeAt(p, areas)?.name ?? null, [areas])
  const start = useMemo(() => defaultStart(panoramas, graph, roomOf), [panoramas, graph, roomOf])

  const here = (stand && byId.get(stand.id)) ?? start
  const hereId = here?.id ?? null
  const wayTo = useMemo(() => (hereId === null ? null : waysFrom(graph, panoramas, hereId)), [graph, panoramas, hereId])

  useEffect(() => {
    let alive = true
    fetch('/api/lern-map')
      .then((r) => (r.ok ? (r.json() as Promise<Partial<LernMapResponse>>) : Promise.reject(new Error(String(r.status)))))
      .then((d) => alive && setData({ ...NOTHING, ...d }))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [attempt])

  const loadLabels = async (id: number) => {
    labelsFor.current = id
    try {
      const r = await fetch(`/api/lern-map/panorama/${id}`)
      if (!r.ok) return
      const { hotspots } = (await r.json()) as { hotspots?: PanoramaHotspotDTO[] }
      if (labelsFor.current === id) setLabels({ of: id, list: hotspots ?? [] })
    } catch {
      // the 360 works without its labels
    }
  }

  /**
   * Which way to face on arrival: along the next arrow of the route; else at the room you came to see; else the way you were walking. A 360
   * that does not know its directions faces away from the arrow back, which is the same thing said the other way round.
   */
  function facing(p: ExplorePanoramaDTO, next: number | null, bearing: number | null, from: number | null): number {
    const ahead = next === null ? null : arrowTo(graph, p.id, next)
    if (ahead?.yaw != null) return ahead.yaw
    if (p.northYaw !== null && bearing !== null) return yawForBearing(p.northYaw, bearing)
    const back = from === null ? null : arrowTo(graph, p.id, from)
    return back?.yaw != null ? normalizeAngle(back.yaw + Math.PI) : camera.get()?.yaw ?? 0
  }

  /** The bearing the camera faces, or was left facing. */
  function heading(): number | null {
    const cam = camera.get()
    const p = cam && byId.get(cam.panoramaId)
    return cam && p && p.northYaw !== null ? bearingForYaw(p.northYaw, cam.yaw) : null
  }

  /** Stand in a 360. A route being followed moves along; stepping off it plans it again from here. */
  function enter(id: number, { from = null, walk, to = goal }: { /** the 360 this was a step from */ from?: number | null; walk?: WalkFrom; to?: Goal | null } = {}) {
    const p = byId.get(id)
    if (!p) return
    let route = to
    if (route && !route.path.includes(id)) {
      const again = waysFrom(graph, panoramas, id)(route.place.targets)
      if (!again) say(`Stąd nie ma drogi do: ${route.place.name}`, { bad: true })
      route = again && { ...route, ...again }
    }
    const at = route ? route.path.indexOf(id) : -1
    const there = route !== null && at === route.path.length - 1
    const bearing = there && route ? bearingToTarget(p, route.target) : walk ? walk.heading : heading()

    setStand({ id, yaw: facing(p, route && !there ? route.path[at + 1] : null, bearing, from), zoom: walk?.zoom ?? undefined, lookAt: there && route && p.northYaw === null ? route.target.name : null })
    setPeek(null)
    setGoal(route)
    setVisited((v) => new Set([...v, id, ...(from === null ? [] : [from])]))
    setLabels((l) => (l?.of === id ? l : null))
    void loadLabels(id)
    sfx.play(route && route !== goal ? 'go' : 'step')
    if (there) sfx.play('good', { at: 0.8 })
    cover()
  }

  /** The way to a place, from where you stand. */
  function lead(place: Place) {
    const way = wayTo?.(place.targets)
    if (hereId === null || !way) return void say(hereId === null ? 'Na planie nie ma jeszcze widoków 360' : `Nie znam jeszcze drogi do: ${place.name}`, { bad: true })
    enter(hereId, { to: { place, path: way.path, target: way.target } })
  }

  /** Have a look at a place without going there. */
  function look(target: PlaceTarget) {
    const view = viewOf(target, panoramas)
    if (!view) return
    const { panorama: p, bearing } = view
    setPeek({ id: p.id, yaw: facing(p, null, bearing, null), lookAt: p.northYaw === null ? target.name : null })
    setLabels((l) => (l?.of === p.id ? l : null))
    void loadLabels(p.id)
    sfx.play('step')
    cover()
  }

  const at = goal && hereId !== null ? goal.path.indexOf(hereId) : -1
  const route = useMemo<RouteNow | null>(() => {
    if (!goal) return null
    const { place, target, path } = goal
    const step = Math.max(0, at)
    const steps = path.length - 1
    let left = 0
    const legs = path.slice(1).flatMap((id, k): Leg[] => {
      const arrow = arrowTo(graph, path[k], id)
      const [from, to] = [byId.get(path[k]), byId.get(id)]
      if (!arrow || !from || !to) return []
      if (k >= step) left += arrow.distance
      return [{ from, to, label: arrow.label, done: k < step }]
    })
    return { place, target, path, legs, step, steps, arrived: step === steps, next: step < steps ? arrowTo(graph, path[step], path[step + 1]) : null, metres: metres(left) }
  }, [goal, at, graph, byId])

  function stop() {
    if (!goal) return
    const was = goal
    setGoal(null)
    uncover()
    if (route?.arrived) say('Trasa zakończona')
    else say('Trasa przerwana', { undo: () => setGoal((g) => g ?? was) })
  }

  const shown = peek ?? stand
  const panorama = shown ? byId.get(shown.id) ?? null : null
  return {
    /** null while it loads */
    data,
    failed,
    retry: () => {
      setFailed(false)
      setAttempt((n) => n + 1)
    },
    areas,
    panoramas,
    byId,
    roomOf,
    camera,
    visited,
    /** Where you stand, or where a walk would start. */
    here,
    wayTo,
    route,
    /** The 360 on the screen. */
    sphere: walking && shown && panorama ? { ...shown, panorama, peek: peek !== null, arrows: graph.get(shown.id) ?? [], labels: labels?.of === shown.id ? labels.list : [] } : null,
    /** The 360s one arrow away from where you stand. */
    nextTo: useMemo(() => new Set((hereId === null ? [] : graph.get(hereId) ?? []).map((a) => a.toId)), [graph, hereId]),
    enter,
    lead,
    look,
    stop,
    close: uncover,
    canSee: (target: PlaceTarget) => viewOf(target, panoramas) !== null,
    loadLabels,
    /** An admin set which way a photo faces: the arrows are worked out from it. */
    turned: (id: number, northYaw: number) => setData((d) => d && { ...d, panoramas: d.panoramas.map((p) => (p.id === id ? { ...p, northYaw } : p)) }),
  }
}

export type SchoolWalk = ReturnType<typeof useSchoolWalk>
export type Sphere = NonNullable<SchoolWalk['sphere']>
