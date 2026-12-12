'use client'

import './explore.css'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { useSession } from 'next-auth/react'
import { toast } from 'sonner'
import { ggArt } from '@/lib/ggAssets'
import { GGMeta } from '@/components/gg'
import AreaMap, { type PlanRoute } from '@/features/explore/AreaMap'
import MiniMapCard from '@/features/explore/MiniMapCard'
import RouteBanner from '@/features/explore/RouteBanner'
import RouteSearch from '@/features/explore/RouteSearch'
import type { ExploreViewerHandle, WalkFrom } from '@/features/explore/ExploreViewer'
import { createCameraStore } from '@/features/explore/cameraStore'
import type { LernMapResponse } from '@/features/explore/exploreTypes'
import {
  arrowTo,
  bearingToTarget,
  buildWalkGraph,
  defaultStart,
  metres,
  planRoute,
  type PlaceHit,
  type PlaceTarget,
  type SearchContext,
  type WalkGraph,
} from '@/features/explore/walkGraph'
import {
  ROOM_TYPE_META,
  bearingBetween,
  normalizeAngle,
  placeAt,
  roomsNear,
  viewpointFor,
  yawForBearing,
  type ExplorePanoramaDTO,
  type MapAreaDTO,
  type PanoramaHotspotDTO,
  type RoomType,
} from '@/lib/mapAreas'
import { AVAILABLE_BUILDINGS, floorLabel, type Building, type Floor } from '@/lib/constants'

/* eslint-disable @next/next/no-img-element -- flat design art from /public at a
   fixed size; the optimiser adds a request per sticker for no benefit. */

/**
 * Eksploruj: the school map, for people who do not know the school yet.
 *
 * Public on purpose: the audience is a new student who has not signed up and is
 * trying to find their form room. `/lern-map` and `/api/lern-map` are both in
 * `PUBLIC_PATHS` (proxy.ts). The page around this (app/lern-map/page.tsx) is a
 * server component with the heading and the intro, so the text is in the HTML;
 * this is the interactive part, and the 360 viewer inside it loads in the
 * browser only.
 *
 * It works the way a map app with street-level photos works:
 *
 *   plan     rooms the admin drew, by name, and a checkpoint for every 360 you
 *            can stand in; the one you are in has a view cone, the ones you
 *            have been to are ticked, the ones a step away are ringed
 *   sphere   the 360 itself, with chevrons on the floor to walk to the next
 *   route    "Jak dojść do…": the way to a room over the arrows, drawn on the
 *            plan, its next arrow lit in the 360 ("Krok 2 z 5")
 *
 * On a phone the sphere fills the screen and the plan is a small card in its
 * corner, which collapses to a chip or opens as a sheet. On a wide screen the
 * plan is a panel beside the sphere.
 */

const CARD =
  'relative rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3.5 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]'

/** Only in the browser: three.js and the viewer have no business in the server render. */
const ExploreViewer = dynamic(() => import('@/features/explore/ExploreViewer'), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-0 w-full flex-1 items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[#1B1524] lg:h-[calc(100dvh-210px)] lg:min-h-[460px] lg:flex-none">
      <span className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#C2B2D8]">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        Wczytywanie widoku 360…
      </span>
    </div>
  ),
})

/** The 360 that is open, and how it was arrived at. */
interface OpenSphere {
  id: number
  /** Sphere yaw to face on arrival. */
  arrivalYaw: number
  /** The zoom a step settles back to. */
  arrivalZoom?: number
  /** For an uncalibrated sphere opened to show a room: face its label. */
  lookAtLabel: string | null
}

/**
 * The plan on a phone while a 360 is open: a card in the sphere's corner, a
 * chip when the card is in the way, or the whole plan as a sheet over it.
 * Ignored on a wide screen, where the plan is a panel beside the sphere.
 */
type MapSheet = 'card' | 'chip' | 'sheet'

/** A route being followed. */
interface ActiveRoute {
  hit: PlaceHit
  /** 360 ids from where it was planned to where it arrives. */
  path: number[]
  target: PlaceTarget
}

/** Side by side starts at Tailwind's `lg`. Read at the moment of a tap, never during render. */
function isWide(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches
}

const roomMeta = (a: { roomType: string }) => ROOM_TYPE_META[a.roomType as RoomType] ?? ROOM_TYPE_META.other

/** A described room as a route goal. */
function areaHit(a: MapAreaDTO): PlaceHit {
  return {
    key: `area-${a.id}`,
    kind: 'area',
    label: a.name,
    detail: roomMeta(a).label,
    targets: [{ name: a.name, building: a.building, floor: a.floor, x: a.x, y: a.y, panoramaId: a.panoramaId, area: a }],
    areaId: a.id,
    panoramaId: null,
  }
}

const EMPTY_GRAPH: WalkGraph = new Map()

/** The list API's answer, with every field present. */
function normalise(d: Partial<LernMapResponse>): LernMapResponse {
  return {
    areas: d.areas ?? [],
    panoramas: d.panoramas ?? [],
    tourLength: d.tourLength ?? 0,
    links: d.links ?? [],
    auto: d.auto ?? {},
  }
}

/** The floor to open on: the lowest one with a 360, else with a room. */
function firstFloor(d: LernMapResponse): Floor | null {
  const b = AVAILABLE_BUILDINGS[0]
  const lowest = (xs: ReadonlyArray<{ building: string; floor: number }>) =>
    xs.filter((x) => x.building === b).reduce<number | null>((m, x) => (m === null || x.floor < m ? x.floor : m), null)
  return (lowest(d.panoramas) ?? lowest(d.areas)) as Floor | null
}

export default function LernMap() {
  const [data, setData] = useState<LernMapResponse | null>(null)
  const [building, setBuilding] = useState<Building>(AVAILABLE_BUILDINGS[0])
  const [floor, setFloor] = useState<Floor>(1)
  const [selected, setSelected] = useState<MapAreaDTO | null>(null)
  /* An area asked for by name, which the map then slides into view. Cleared
     by a click on the map itself: something you clicked is already in view,
     and yanking it into the middle would move the plan under the cursor. */
  const [jumpId, setJumpId] = useState<number | null>(null)
  const [tourStep, setTourStep] = useState<number | null>(null)
  const [open, setOpen] = useState<OpenSphere | null>(null)
  const [hotspots, setHotspots] = useState<{ panoramaId: number; list: PanoramaHotspotDTO[] } | null>(null)
  const [mapSheet, setMapSheet] = useState<MapSheet>('card')
  const [calibrating, setCalibrating] = useState(false)
  const [calibrationSaving, setCalibrationSaving] = useState(false)
  /** 360s stood in during this visit. Kept in memory only: a new visit starts clean. */
  const [visited, setVisited] = useState<ReadonlySet<number>>(() => new Set())
  const [route, setRoute] = useState<ActiveRoute | null>(null)
  /** "Jak dojść do…" opened over the sphere. */
  const [askRoute, setAskRoute] = useState(false)
  /** Where the camera in the open sphere points; the plan's cone listens. */
  const [camera] = useState(createCameraStore)
  /** The sphere the latest labels request is for, so a slow answer for a sphere you walked out of is dropped. */
  const labelsFor = useRef<number | null>(null)
  const viewerRef = useRef<ExploreViewerHandle | null>(null)

  /* The page is public, so most visitors have no session at all. An admin
     looking at the empty state should not have to remember where the editor
     lives; this is the only place it is obvious that the map needs writing. */
  const { data: session } = useSession()
  const isAdmin = Boolean(session?.user?.isAdmin)

  const areas = data?.areas ?? null
  const panoramas = useMemo(() => data?.panoramas ?? [], [data])

  /** Every arrow of every 360, built once per load (walkGraph.ts). */
  const graph = useMemo<WalkGraph>(
    () => (data ? buildWalkGraph(data.panoramas, data.links, data.auto) : EMPTY_GRAPH),
    [data],
  )
  const panoramaById = useMemo(() => new Map(panoramas.map((p) => [p.id, p])), [panoramas])

  // The map, the 360s and their arrows, once. Its state lands in the fetch's
  // callbacks, never in the effect body.
  useEffect(() => {
    let alive = true
    fetch('/api/lern-map')
      .then((res) => (res.ok ? res.json() : {}))
      .catch(() => ({}))
      .then((d: Partial<LernMapResponse>) => {
        if (!alive) return
        const next = normalise(d)
        setData(next)
        const first = firstFloor(next)
        if (first !== null) setFloor(first)
      })
    return () => { alive = false }
  }, [])

  /** The labels of one sphere. Fetched after the sphere starts loading, never before it. */
  const loadHotspots = useCallback(async (id: number) => {
    labelsFor.current = id
    try {
      const res = await fetch(`/api/lern-map/panorama/${id}`)
      if (!res.ok || labelsFor.current !== id) return
      const d: { hotspots: PanoramaHotspotDTO[] } = await res.json()
      if (labelsFor.current === id) setHotspots({ panoramaId: id, list: d.hotspots ?? [] })
    } catch {
      /* the sphere works without its labels */
    }
  }, [])

  const placeOf = useCallback(
    (p: ExplorePanoramaDTO) => placeAt(p, areas ?? [])?.name ?? null,
    [areas],
  )

  /**
   * Open a 360, step into one, or jump to one.
   *
   * `heading` is the plan bearing you were walking along, so a calibrated
   * sphere opens facing the same way and the walk keeps its direction. In an
   * uncalibrated one a step faces away from the arrow back to where you came
   * from, which is the same thing said the other way round. `lookAt` is a room
   * to face instead. A route being followed moves along: stepping off it plans
   * it again from here, and arriving turns you to the goal.
   */
  const openSphere = useCallback((
    id: number,
    opts: {
      heading?: number | null
      zoom?: number | null
      lookAt?: { bearing: number | null; label: string }
      /** The 360 this was a step from. */
      fromId?: number | null
      /** Replaces the route being followed (null ends it). */
      route?: ActiveRoute | null
    } = {},
  ) => {
    const p = panoramaById.get(id)
    if (!p) return

    let r = opts.route !== undefined ? opts.route : route
    if (r && !r.path.includes(id)) {
      const again = planRoute(graph, panoramas, id, r.hit.targets)
      if (again) {
        r = { ...r, path: again.path, target: again.target }
      } else {
        toast.error(`Stąd nie ma drogi do: ${r.hit.label}`)
        r = null
      }
    }
    let lookAt = opts.lookAt
    // Following a route: face the next arrow of it, so the lit one is in
    // front of you, or on arrival the place itself.
    const at = r ? r.path.indexOf(id) : -1
    const ahead = r && at >= 0 && at < r.path.length - 1 ? arrowTo(graph, id, r.path[at + 1]) : null
    if (r && at === r.path.length - 1) {
      lookAt = { bearing: bearingToTarget(p, r.target), label: r.target.name }
    }

    const bearing = lookAt?.bearing ?? opts.heading ?? null
    let arrivalYaw: number
    if (ahead?.yaw != null) {
      arrivalYaw = ahead.yaw
    } else if (p.northYaw !== null && bearing !== null) {
      arrivalYaw = yawForBearing(p.northYaw, bearing)
    } else {
      const back = opts.fromId != null ? arrowTo(graph, id, opts.fromId) : null
      arrivalYaw = back?.yaw != null
        ? normalizeAngle(back.yaw + Math.PI)
        // Nothing to aim by: keep the camera where it was.
        : viewerRef.current?.yaw() ?? 0
    }

    setOpen({
      id,
      arrivalYaw,
      arrivalZoom: opts.zoom ?? undefined,
      lookAtLabel: p.northYaw === null ? lookAt?.label ?? null : null,
    })
    setRoute(r)
    setVisited((v) => {
      if (v.has(id) && (opts.fromId == null || v.has(opts.fromId))) return v
      const next = new Set(v)
      next.add(id)
      if (opts.fromId != null) next.add(opts.fromId)
      return next
    })
    setHotspots((h) => (h?.panoramaId === id ? h : null))
    setBuilding(p.building as Building)
    setFloor(p.floor as Floor)
    setCalibrating(false)
    setAskRoute(false)
    // A step or a jump from the plan sheet goes back to the sphere to watch it.
    setMapSheet((s) => (s === 'sheet' ? 'card' : s))
    void loadHotspots(id)
  }, [panoramaById, panoramas, graph, route, loadHotspots])

  const openPanorama = open ? panoramaById.get(open.id) ?? null : null
  const arrows = useMemo(() => (open ? graph.get(open.id) ?? [] : []), [graph, open])
  const adjacentIds = useMemo(() => new Set(arrows.map((a) => a.toId)), [arrows])

  /* ── The route ─────────────────────────────────────────────────────────── */

  const stepIndex = route && open ? route.path.indexOf(open.id) : -1
  const arrived = route !== null && stepIndex === route.path.length - 1
  const routeNextId = route && stepIndex >= 0 && !arrived ? route.path[stepIndex + 1] : null
  const nextArrow = open && routeNextId !== null ? arrowTo(graph, open.id, routeNextId) : null
  const metresLeft = useMemo(() => {
    if (!route || stepIndex < 0) return 0
    let d = 0
    for (let i = stepIndex + 1; i < route.path.length; i++) d += arrowTo(graph, route.path[i - 1], route.path[i])?.distance ?? 0
    return metres(d)
  }, [route, stepIndex, graph])
  const planRouteLine = useMemo<PlanRoute | null>(() => (route ? {
    path: route.path,
    stepIndex: Math.max(0, stepIndex),
    goal: route.target,
  } : null), [route, stepIndex])

  /**
   * Start a route to a place: from the 360 you stand in, or, with none open,
   * from the entrance, which then opens so the walk can begin.
   */
  const startRoute = useCallback((hit: PlaceHit) => {
    const from = open?.id ?? defaultStart(panoramas, placeOf)?.id ?? null
    if (from === null) {
      toast.error('Na planie nie ma jeszcze widoków 360')
      return
    }
    const planned = planRoute(graph, panoramas, from, hit.targets)
    if (!planned) {
      toast.error(`Nie znam jeszcze drogi do: ${hit.label}`)
      return
    }
    setTourStep(null)
    setAskRoute(false)
    const next: ActiveRoute = { hit, path: planned.path, target: planned.target }
    if (open?.id === from && planned.path.length > 1) {
      setRoute(next)
      setMapSheet((s) => (s === 'sheet' ? 'card' : s))
      // The first step may be behind you.
      viewerRef.current?.faceTo(planned.path[1])
      return
    }
    // Opening (or already there): openSphere faces the goal on arrival.
    openSphere(from, { route: next, heading: viewerRef.current?.heading() ?? null })
  }, [open, panoramas, placeOf, graph, openSphere])

  const endRoute = useCallback(() => setRoute(null), [])

  const searchCtx = useMemo<SearchContext>(
    () => ({ areas: areas ?? [], panoramas, placeName: placeOf }),
    [areas, panoramas, placeOf],
  )

  /** The tour, in author order. */
  const tour = useMemo(() => areas ?? [], [areas])
  const tourArea = tourStep !== null ? tour[tourStep] : null

  /**
   * Pick a room: select it, and show it from the best 360 there is, facing it.
   *
   * On a phone the sphere is a whole-screen sheet, so it only opens when asked
   * ("Zobacz w 360" on the card); popping it over the plan the moment a room is
   * tapped would hide the card that was just asked for.
   */
  const selectArea = useCallback((a: MapAreaDTO, opts: { jump?: boolean; show?: boolean } = {}) => {
    setSelected(a)
    setJumpId(opts.jump ? a.id : null)
    setBuilding(a.building as Building)
    setFloor(a.floor as Floor)
    const vp = viewpointFor(a, panoramas)
    if (vp && (opts.show ?? isWide())) {
      openSphere(vp.panorama.id, { lookAt: { bearing: vp.bearing, label: a.name } })
    }
  }, [panoramas, openSphere])

  /* Moving the tour moves the map. Done here rather than in an effect on
     `tourStep`: this repo lints `react-hooks/set-state-in-effect` as an error,
     and an effect would also mean a render where the card shows the new stop
     while the map still shows the old floor. */
  const goToStep = useCallback((index: number) => {
    const area = tour[index]
    if (!area) return
    setTourStep(index)
    selectArea(area, { jump: true })
  }, [tour, selectArea])

  const startTour = useCallback(() => {
    if (tour.length === 0) return
    goToStep(0)
  }, [tour.length, goToStep])

  /** A search hit on the page: a room is shown, a 360 opened, a kind of place routed to. */
  const pickPlace = useCallback((hit: PlaceHit) => {
    setTourStep(null)
    if (hit.kind === 'area' && hit.areaId !== null) {
      const area = (areas ?? []).find((a) => a.id === hit.areaId)
      if (area) selectArea(area, { jump: true })
      return
    }
    if (hit.kind === 'panorama' && hit.panoramaId !== null) {
      setSelected(null)
      openSphere(hit.panoramaId, { heading: viewerRef.current?.heading() ?? null })
      return
    }
    startRoute(hit)
  }, [areas, selectArea, openSphere, startRoute])

  /**
   * A checkpoint on the plan. One arrow away, it is a step, with the turn and
   * the lean; further, a jump that only fades, facing the way you looked.
   */
  const tapCheckpoint = useCallback((p: ExplorePanoramaDTO) => {
    if (open && p.id === open.id) {
      setMapSheet((s) => (s === 'sheet' ? 'card' : s))
      return
    }
    if (open && viewerRef.current?.walkTo(p.id)) {
      setMapSheet((s) => (s === 'sheet' ? 'card' : s))
      return
    }
    openSphere(p.id, { heading: viewerRef.current?.heading() ?? null })
  }, [open, openSphere])

  const floorsWithContent = useMemo(() => {
    const set = new Set<Floor>()
    for (const a of areas ?? []) if (a.building === building) set.add(a.floor as Floor)
    for (const p of panoramas) if (p.building === building) set.add(p.floor as Floor)
    return [...set].sort((a, b) => a - b)
  }, [areas, panoramas, building])

  const roomsHere = useMemo(
    () => (areas ?? [])
      .filter((a) => a.building === building && a.floor === floor)
      .sort((a, b) => a.name.localeCompare(b.name, 'pl')),
    [areas, building, floor],
  )

  const closeSphere = useCallback(() => {
    setOpen(null)
    setHotspots(null)
    setCalibrating(false)
    setRoute(null)
    setAskRoute(false)
    setMapSheet('card')
    labelsFor.current = null
  }, [])

  /* ── Admin: labels and direction, authored from inside the sphere ─────────── */

  const addHotspot = useCallback(async (spot: {
    yaw: number; pitch: number; name: string; description: string; roomType: RoomType
  }) => {
    if (!open) return
    const res = await fetch(`/api/admin/panoramas/${open.id}/hotspots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(spot),
    })
    if (res.ok) await loadHotspots(open.id)
    else toast.error('Nie udało się zapisać etykiety')
  }, [open, loadHotspots])

  const deleteHotspot = useCallback(async (id: number) => {
    if (!open) return
    const res = await fetch(`/api/admin/panoramas/${open.id}/hotspots`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    if (res.ok) await loadHotspots(open.id)
    else toast.error('Nie udało się usunąć etykiety')
  }, [open, loadHotspots])

  /** Save which yaw of a photo looks at the top of the plan. */
  const saveNorthYaw = useCallback(async (id: number, northYaw: number) => {
    setCalibrationSaving(true)
    try {
      const res = await fetch(`/api/admin/panoramas/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ northYaw }),
      })
      if (!res.ok) {
        toast.error('Nie udało się zapisać kierunku')
        return false
      }
      // The arrows are worked out from `northYaw`, so the walk graph is rebuilt.
      setData((d) => (d ? { ...d, panoramas: d.panoramas.map((p) => (p.id === id ? { ...p, northYaw } : p)) } : d))
      return true
    } catch {
      toast.error('Nie udało się zapisać kierunku')
      return false
    } finally {
      setCalibrationSaving(false)
    }
  }, [])

  /**
   * The calibrating click. The camera is looking at something; the admin has
   * just clicked the same thing on the plan. The bearing from the panorama to
   * that point is the bearing the camera faces, which fixes `northYaw`.
   */
  const pickDirection = useCallback(async (x: number, y: number) => {
    const p = openPanorama
    const cam = camera.get()
    if (!p || !cam || cam.panoramaId !== p.id) return
    if (Math.hypot(x - p.x, y - p.y) < 20) {
      toast.error('Kliknij dalej od kropki, w miejsce, na które patrzysz')
      return
    }
    const northYaw = normalizeAngle(cam.yaw - bearingBetween(p, { x, y }))
    if (await saveNorthYaw(p.id, northYaw)) {
      setCalibrating(false)
      setMapSheet('card')
      toast.success('Kierunek zapisany. Strzałki stoją już na podłodze.')
    }
  }, [openPanorama, camera, saveNorthYaw])

  const nudgeDirection = useCallback((delta: number) => {
    const p = openPanorama
    if (!p || p.northYaw === null) return
    void saveNorthYaw(p.id, normalizeAngle(p.northYaw + delta))
  }, [openPanorama, saveNorthYaw])

  if (areas === null) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--gg-pink)]" aria-hidden />
        <GGMeta className="dark">Wczytywanie planu…</GGMeta>
      </div>
    )
  }

  if (areas.length === 0 && panoramas.length === 0) {
    /* The honest empty state. The machinery ships before the Polish
       descriptions do, and pretending otherwise with fake pins would be
       worse than saying so. */
    return (
      <div className={`${CARD} mx-auto mt-6 max-w-[460px] -rotate-[0.4deg] text-center`}>
        <img src={ggArt('exploreSchool')} alt="" aria-hidden draggable={false} className="mx-auto w-[120px]" />
        <p className="m-0 mt-3 font-hand text-[24px] text-[var(--gg-muted)]">mapa się jeszcze tworzy</p>
        <GGMeta className="mt-1 block">Wkrótce opiszemy tu każdą salę</GGMeta>

        {isAdmin && (
          <Link
            href="/admin/lern-map"
            className="mt-4 inline-flex min-h-11 items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3.5 py-2 font-display text-[13px] uppercase tracking-[1px] text-[#141118] no-underline shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-0.5"
          >
            Opisz sale w panelu admina →
          </Link>
        )}

        <Link href="/" className="mt-4 block py-2 font-mono text-[11px] text-[var(--gg-link)] no-underline">
          ← strona główna
        </Link>
      </div>
    )
  }

  const viewpoint = selected ? viewpointFor(selected, panoramas) : null
  const showingSelected = Boolean(viewpoint && open?.id === viewpoint.panorama.id)
  const sheet = Boolean(openPanorama) && mapSheet === 'sheet'
  const youAreOn = openPanorama && openPanorama.building === building ? [openPanorama.floor as Floor] : []

  /* Over the sphere: the route, or the way to start one. */
  const topBar = route ? (
    <RouteBanner
      targetLabel={route.target.name}
      step={Math.max(1, stepIndex + 1)}
      total={Math.max(1, route.path.length - 1)}
      nextLabel={nextArrow?.label ?? null}
      metresLeft={metresLeft}
      arrived={arrived}
      onShowNext={routeNextId !== null ? () => { viewerRef.current?.faceTo(routeNextId) } : undefined}
      onCancel={endRoute}
    />
  ) : askRoute ? (
    <div className="pointer-events-auto flex w-full max-w-[560px] items-start gap-1.5">
      <RouteSearch
        ctx={searchCtx}
        onPick={startRoute}
        onClose={() => setAskRoute(false)}
        placeholder="Dokąd? Np. „12”, „toaleta”, „sklepik”"
        label="Jak dojść do: wpisz salę lub miejsce"
        autoFocus
        tone="sphere"
        className="min-w-0 flex-1"
      />
      <button
        type="button"
        onClick={() => setAskRoute(false)}
        aria-label="Zamknij wyszukiwanie trasy"
        className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] font-mono text-[14px] font-bold text-[var(--gg-ink)]"
      >
        ✕
      </button>
    </div>
  ) : (
    <button
      type="button"
      onClick={() => setAskRoute(true)}
      className="pointer-events-auto flex min-h-11 cursor-pointer items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 font-display text-[13px] uppercase tracking-[1px] text-[var(--gg-ink)] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.45)] hover:text-[var(--gg-pink)]"
    >
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden>
        <path d="M8 15s5-4.6 5-8.5A5 5 0 0 0 3 6.5C3 10.4 8 15 8 15z" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="8" cy="6.5" r="1.8" fill="currentColor" />
      </svg>
      Jak dojść do…
    </button>
  )

  return (
    <>
      {/* Search, and the tour. Search first, because "which room is 214"
          is the single most common reason anybody opens this page. */}
      <div className="flex items-center gap-2">
        <RouteSearch
          ctx={searchCtx}
          onPick={pickPlace}
          placeholder="Szukaj sali lub miejsca, np. „12”, „toaleta”"
          label="Szukaj sali lub miejsca"
          className="min-w-0 flex-1 sm:max-w-[560px]"
        />

        {tour.length > 0 && (
          <button
            type="button"
            onClick={startTour}
            className="min-h-11 flex-none cursor-pointer whitespace-nowrap rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3 py-2 font-display text-[13px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5 sm:ml-auto sm:px-3.5 sm:text-[14px]"
            style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
          >
            {/* The name is the visible text (WCAG 2.5.3), so a voice user can
                say what they see; the phone's short label gets the rest read out. */}
            <span aria-hidden>▸ </span>
            <span className="sm:hidden">Wycieczka</span>
            <span className="sr-only sm:hidden"> po szkole, przystanki: {tour.length}</span>
            <span className="hidden sm:inline">Zacznij wycieczkę ({tour.length})</span>
          </button>
        )}
      </div>

      {AVAILABLE_BUILDINGS.length > 1 && (
        <div className="flex gap-1.5" role="group" aria-label="Budynek">
          {AVAILABLE_BUILDINGS.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBuilding(b)}
              aria-pressed={b === building}
              className={`min-h-11 cursor-pointer border-2 border-[var(--gg-edge)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] ${
                b === building ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'
              }`}
            >
              {b}
            </button>
          ))}
        </div>
      )}

      <div className={openPanorama ? 'grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]' : ''}>
        {openPanorama && open && (
          /* On a phone the sphere is a sheet over the whole viewport rather than
             a box in the page flow: in the flow it began below the header and
             the search box, so a tall sphere hung off the bottom of the screen,
             and `fixed` also takes the mobile URL bar out of the sum. */
          <div className="fixed inset-0 z-50 flex flex-col bg-[var(--gg-deep)] p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:static lg:z-auto lg:order-last lg:block lg:bg-transparent lg:p-0 lg:pb-0">
            <ExploreViewer
              ref={viewerRef}
              panorama={openPanorama}
              arrivalYaw={open.arrivalYaw}
              arrivalZoom={open.arrivalZoom}
              hotspots={hotspots?.panoramaId === openPanorama.id ? hotspots.list : []}
              arrows={arrows}
              panoramaById={panoramaById}
              routeNextId={routeNextId}
              placeName={placeOf(openPanorama)}
              nearby={roomsNear(openPanorama, areas).map((a) => a.name)}
              onWalk={(id: number, from: WalkFrom) => openSphere(id, { heading: from.heading, zoom: from.zoom, fromId: open.id })}
              onClose={closeSphere}
              camera={camera}
              lookAtLabel={open.lookAtLabel}
              onAddHotspot={isAdmin ? addHotspot : undefined}
              onDeleteHotspot={isAdmin ? deleteHotspot : undefined}
              calibration={isAdmin ? {
                active: calibrating,
                saving: calibrationSaving,
                onToggle: () => setCalibrating((c) => !c),
                onNudge: nudgeDirection,
                onPickOnPlan: () => setMapSheet('sheet'),
              } : undefined}
              topBar={topBar}
              corner={(
                <MiniMapCard
                  panorama={openPanorama}
                  panoramas={panoramas}
                  camera={camera}
                  route={planRouteLine}
                  visitedIds={visited}
                  collapsed={mapSheet === 'chip'}
                  onExpand={() => setMapSheet('sheet')}
                  onCollapse={() => setMapSheet('chip')}
                  onRestore={() => setMapSheet('card')}
                />
              )}
              className="min-h-0 w-full flex-1 shadow-[0_0_0_3px_var(--gg-halo),6px_8px_0_var(--gg-shadow)] lg:h-[calc(100dvh-210px)] lg:min-h-[460px] lg:flex-none"
            />
          </div>
        )}

        {/* The plan. Beside the sphere on a wide screen; on a phone, in the
            page until a 360 opens, then a sheet over the sphere when asked. */}
        <div
          className={
            sheet
              ? 'fixed inset-0 z-[60] flex flex-col gap-2 bg-[var(--gg-deep)] p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:static lg:z-auto lg:block lg:bg-transparent lg:p-0 lg:pb-0'
              : openPanorama ? 'hidden lg:block' : 'block'
          }
          onKeyDown={sheet ? (e) => { if (e.key === 'Escape') setMapSheet('card') } : undefined}
          role={sheet ? 'dialog' : undefined}
          aria-modal={sheet ? true : undefined}
          aria-label={sheet ? `Plan szkoły, ${floorLabel(building, floor)}` : undefined}
        >
          {sheet && (
            <div className="flex flex-none items-center gap-2 lg:hidden">
              <p className="m-0 min-w-0 flex-1 truncate font-display text-[15px] uppercase tracking-[1px] text-white">
                Plan · {floorLabel(building, floor)}
              </p>
              <button
                type="button"
                autoFocus
                onClick={() => setMapSheet('card')}
                className="flex min-h-11 flex-none cursor-pointer items-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.45)]"
              >
                ← Wróć do 360
              </button>
            </div>
          )}
          <div className={sheet ? 'relative min-h-0 flex-1 lg:flex-none' : 'relative'}>
            <AreaMap
              building={building}
              floor={floor}
              areas={areas}
              panoramas={panoramas}
              selectedId={selected?.id ?? null}
              focusId={tourArea?.id ?? jumpId}
              selectedPanoramaId={openPanorama?.id ?? null}
              camera={camera}
              panoramaLabel={(p) => placeOf(p) ?? p.name}
              onSelect={(a) => { setTourStep(null); selectArea(a) }}
              onSelectPanorama={tapCheckpoint}
              onPick={calibrating && openPanorama ? (x, y) => void pickDirection(x, y) : undefined}
              visitedIds={visited}
              adjacentIds={adjacentIds}
              route={planRouteLine}
              onFloorChange={setFloor}
              floorChoices={floorsWithContent}
              floorMarks={youAreOn}
              floorMarkLabel=", tu jesteś"
              hint={selected || calibrating || route ? undefined : 'Kropka = widok 360 · przeciągnij plan, kółko lub dwa palce: zoom'}
              className={`w-full shadow-[0_0_0_3px_var(--gg-halo),6px_8px_0_var(--gg-shadow)] ${
                sheet
                  ? 'h-full lg:h-[calc(100dvh-210px)] lg:min-h-[460px]'
                  // Below lg the plan fills what the header and the search row leave.
                  : 'h-[calc(100dvh-190px)] min-h-[360px] lg:h-[calc(100dvh-210px)] lg:min-h-[460px]'
              }`}
            />

            {/* The picked room, on the plan rather than under it. On a phone it
                is a sheet at the foot of the screen: the plan runs to the bottom
                edge, and a card pinned to the plan's own foot sat below the fold
                where nobody saw it. */}
            {selected && !calibrating && (
              <div className={`${CARD} fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 max-h-[46dvh] overflow-y-auto lg:absolute lg:inset-x-auto lg:bottom-2 lg:left-2 lg:z-20 lg:max-h-none lg:w-[min(360px,calc(100%-4.5rem))] lg:-rotate-[0.3deg] lg:overflow-visible`}>
                <span
                  className="absolute -top-3 left-3 -rotate-2 border-2 border-[var(--gg-edge)] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1.5px] shadow-[2px_2px_0_var(--gg-shadow)]"
                  style={{ background: roomMeta(selected).colour, color: roomMeta(selected).ink }}
                >
                  {roomMeta(selected).label}
                </span>

                <div className="flex items-start justify-between gap-3 pt-1">
                  <div className="min-w-0">
                    <p className="m-0 font-display text-[18px] uppercase leading-tight tracking-[1px] text-[var(--gg-ink)]">
                      {selected.name}
                    </p>
                    <GGMeta className="mt-0.5 block">
                      {selected.building} · {floorLabel(selected.building as Building, selected.floor as Floor)}
                      {tourStep !== null ? ` · ${tourStep + 1} / ${tour.length}` : ''}
                    </GGMeta>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setSelected(null); setTourStep(null); setJumpId(null) }}
                    aria-label="Zamknij opis sali"
                    className="h-11 w-11 flex-none cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] font-mono text-[12px] font-bold text-[var(--gg-ink)]"
                  >
                    ✕
                  </button>
                </div>

                {selected.description && (
                  <p className="m-0 mt-1.5 max-h-[6.5em] overflow-y-auto font-ui text-[13px] leading-snug text-[var(--gg-muted)]">
                    {selected.description}
                  </p>
                )}

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {panoramas.length > 0 && (
                    <button
                      type="button"
                      onClick={() => startRoute(areaHit(selected))}
                      className="min-h-11 cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-white shadow-[2px_2px_0_var(--gg-shadow)]"
                    >
                      Jak dojść →
                    </button>
                  )}
                  {viewpoint && !showingSelected && (
                    <button
                      type="button"
                      onClick={() => openSphere(viewpoint.panorama.id, { lookAt: { bearing: viewpoint.bearing, label: selected.name } })}
                      className="min-h-11 cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]"
                    >
                      Zobacz w 360
                    </button>
                  )}
                </div>
                {showingSelected && (
                  <GGMeta className="mt-2 block">Widok 360 pokazuje tę salę</GGMeta>
                )}

                {tourStep !== null && (
                  <div className="mt-3 flex items-center justify-between gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-2.5">
                    <button
                      type="button"
                      disabled={tourStep === 0}
                      onClick={() => goToStep(Math.max(0, tourStep - 1))}
                      className="min-h-11 cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] disabled:opacity-40"
                    >
                      ← Wstecz
                    </button>

                    {/* Progress dots, so the walk has a visible length. */}
                    <span className="flex flex-wrap justify-center gap-1" aria-hidden>
                      {tour.slice(0, 20).map((a, i) => (
                        <span
                          key={a.id}
                          className="h-1.5 w-1.5 rounded-full border border-[var(--gg-edge)]"
                          style={{ background: i <= tourStep ? 'var(--gg-pink)' : 'transparent' }}
                        />
                      ))}
                    </span>

                    {tourStep < tour.length - 1 ? (
                      <button
                        type="button"
                        onClick={() => goToStep(Math.min(tour.length - 1, tourStep + 1))}
                        className="min-h-11 cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]"
                      >
                        Dalej →
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setTourStep(null)}
                        className="min-h-11 cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118]"
                      >
                        Koniec
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Every room on this floor by name: the other way to pick one, for a
          reader who does not know where on the drawing to look. */}
      {roomsHere.length > 0 && (
        <section aria-label={`Sale: ${floorLabel(building, floor)}`} className="flex flex-col gap-1.5">
          {/* On the page backdrop, which is dark in both themes. */}
          <GGMeta className="dark">Sale na piętrze {floorLabel(building, floor)}</GGMeta>
          <div className="flex flex-wrap gap-1.5">
            {roomsHere.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => { setTourStep(null); selectArea(a, { jump: true }) }}
                aria-pressed={selected?.id === a.id}
                className={`flex min-h-11 cursor-pointer items-center gap-1.5 border-2 px-2.5 py-1.5 font-ui text-[12px] font-bold shadow-[2px_2px_0_var(--gg-shadow)] ${
                  selected?.id === a.id
                    ? 'border-[var(--gg-pink)] bg-[var(--gg-card)] text-[var(--gg-ink)]'
                    : 'border-[var(--gg-edge)] bg-[var(--gg-card)] text-[var(--gg-ink)] hover:border-[var(--gg-pink)]'
                }`}
              >
                <span
                  aria-hidden
                  className="h-2.5 w-2.5 flex-none rounded-full border border-[var(--gg-edge)]"
                  style={{ background: roomMeta(a).colour }}
                />
                {a.name}
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
