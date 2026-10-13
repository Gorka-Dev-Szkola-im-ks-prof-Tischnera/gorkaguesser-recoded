'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { useSession } from 'next-auth/react'
import { toast } from 'sonner'
import { ggArt } from '@/lib/ggAssets'
import { GGGrain, GGMeta } from '@/components/gg'
import AreaMap from '@/features/explore/AreaMap'
import ExploreViewer from '@/features/explore/ExploreViewer'
import { createCameraStore } from '@/features/explore/cameraStore'
import {
  ROOM_TYPE_META,
  bearingBetween,
  neighboursOf,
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
import { AVAILABLE_BUILDINGS, FLOORS, FLOOR_MAP_IMAGES, floorLabel, type Building, type Floor } from '@/lib/constants'

/* eslint-disable @next/next/no-img-element -- flat design art from /public at a
   fixed size; the optimiser adds a request per sticker for no benefit. */

/**
 * Eksploruj: the school map, for people who do not know the school yet.
 *
 * Public on purpose: the audience is a new student who has not signed up and is
 * trying to find their form room. `/lern-map` and `/api/lern-map` are both in
 * `PUBLIC_PATHS` (proxy.ts).
 *
 * It works the way a map app with street-level photos works:
 *
 *   plan     rooms the admin drew, by name, and a dot for every 360 you can
 *            stand in; the 360 you are in is "you are here" with a view cone
 *   sphere   the 360 itself, with arrows on the floor to walk to the next one
 *
 * Picking a room finds the best 360 to see it from and opens it facing the
 * room. A dot opens its 360. Clicking an arrow, or the floor in its direction,
 * walks. The plan follows you and the cone turns as you look around.
 *
 * Three ways in over the same data:
 *   browse   tap a room or a dot
 *   tour     walk the rooms in `orderIndex` order, one at a time
 *   search   type a room name and go straight there
 *
 * The tour is an ordering over `MapArea`, not a second data model, so writing
 * a tour is reordering the list you already wrote.
 */

const CARD =
  'relative rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3.5 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]'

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
 * Which of the two panels a phone is showing.
 *
 * On a wide screen the plan and the sphere sit side by side and this is ignored.
 * Stacked on a phone they were 62vh each with the second one entirely below the
 * fold: you tapped a pin, the sphere opened, and the plan you were reading
 * vanished under it. One at a time, switched by a tab, is the version that fits
 * on the device this is used on, standing in a corridor, one-handed.
 *
 * The sphere half is a sheet over the whole viewport rather than a box in the
 * page flow. In the flow it began below the back row, the title, the search box
 * and the tabs, so a tall sphere hung off the bottom of the screen. `fixed` also
 * takes the mobile URL bar out of the sum: `vh` counts the space behind it,
 * `fixed` does not.
 */
type MobileView = 'map' | 'sphere'

/** One row of the search dropdown: an area or a 360, unified. */
interface SearchHit {
  key: string
  kind: 'area' | 'panorama'
  id: number
  name: string
  building: string
  floor: number
  detail: string
}

/** Side by side starts at Tailwind's `lg`. Read at the moment of a tap, never during render. */
function isWide(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches
}

const roomMeta = (a: { roomType: string }) => ROOM_TYPE_META[a.roomType as RoomType] ?? ROOM_TYPE_META.other

export default function LernMapPage() {
  const [areas, setAreas] = useState<MapAreaDTO[] | null>(null)
  const [panoramas, setPanoramas] = useState<ExplorePanoramaDTO[]>([])
  const [building, setBuilding] = useState<Building>(AVAILABLE_BUILDINGS[0])
  const [floor, setFloor] = useState<Floor>(1)
  const [selected, setSelected] = useState<MapAreaDTO | null>(null)
  /* An area asked for by name, which the map then slides into view. Cleared
     by a click on the map itself: something you clicked is already in view,
     and yanking it into the middle would move the plan under the cursor. */
  const [jumpId, setJumpId] = useState<number | null>(null)
  const [tourStep, setTourStep] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<OpenSphere | null>(null)
  const [hotspots, setHotspots] = useState<{ panoramaId: number; list: PanoramaHotspotDTO[] } | null>(null)
  const [mobileView, setMobileView] = useState<MobileView>('map')
  const [calibrating, setCalibrating] = useState(false)
  const [calibrationSaving, setCalibrationSaving] = useState(false)
  /** Where the camera in the open sphere points; the plan's cone listens. */
  const [camera] = useState(createCameraStore)
  /** The sphere the latest labels request is for, so a slow answer for a sphere you walked out of is dropped. */
  const labelsFor = useRef<number | null>(null)

  /* The page is public, so most visitors have no session at all. An admin
     looking at the empty state should not have to remember where the editor
     lives; this is the only place it is obvious that the map needs writing. */
  const { data: session } = useSession()
  const isAdmin = Boolean(session?.user?.isAdmin)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/lern-map')
      const d = res.ok ? await res.json() : { areas: [], panoramas: [] }
      setAreas(d.areas ?? [])
      setPanoramas(d.panoramas ?? [])
    } catch {
      setAreas([])
    }
  }, [])

  useEffect(() => { void load() }, [load])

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

  /**
   * Open a 360, or step into one.
   *
   * `heading` is the plan bearing you were walking along, so a calibrated
   * sphere opens facing the same way and the walk keeps its direction.
   * `lookAt` is a room to face instead. Also moves the plan to that floor, so
   * the dot you are standing on is the dot you can see.
   */
  const openSphere = useCallback((
    id: number,
    opts: { heading?: number | null; zoom?: number | null; lookAt?: { bearing: number | null; label: string } } = {},
  ) => {
    const p = panoramas.find((x) => x.id === id)
    if (!p) return
    const bearing = opts.heading ?? opts.lookAt?.bearing ?? null
    const arrivalYaw = p.northYaw !== null && bearing !== null ? yawForBearing(p.northYaw, bearing) : 0
    setOpen({
      id,
      arrivalYaw,
      arrivalZoom: opts.zoom ?? undefined,
      lookAtLabel: p.northYaw === null ? opts.lookAt?.label ?? null : null,
    })
    setHotspots((h) => (h?.panoramaId === id ? h : null))
    setBuilding(p.building as Building)
    setFloor(p.floor as Floor)
    setCalibrating(false)
    // Opening a 360 is a request to look at it. Done here rather than in an
    // effect on `open`, which this repo lints as an error.
    setMobileView('sphere')
    void loadHotspots(id)
  }, [panoramas, loadHotspots])

  const openPanorama = useMemo(
    () => (open ? panoramas.find((p) => p.id === open.id) ?? null : null),
    [open, panoramas],
  )

  const neighbours = useMemo(
    () => (openPanorama ? neighboursOf(openPanorama, panoramas, areas ?? []) : []),
    [openPanorama, panoramas, areas],
  )

  const placeOf = useCallback(
    (p: ExplorePanoramaDTO) => placeAt(p, areas ?? [])?.name ?? null,
    [areas],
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

  const floorsWithContent = useMemo(() => {
    const set = new Set<number>()
    for (const a of areas ?? []) if (a.building === building) set.add(a.floor)
    for (const p of panoramas) if (p.building === building) set.add(p.floor)
    return set
  }, [areas, panoramas, building])

  const roomsHere = useMemo(
    () => (areas ?? [])
      .filter((a) => a.building === building && a.floor === floor)
      .sort((a, b) => a.name.localeCompare(b.name, 'pl')),
    [areas, building, floor],
  )

  /**
   * Search across both layers.
   *
   * Client-side, because everything the map draws is already in memory: an API
   * round trip per keystroke would be slower and would buy nothing. Matches the
   * name first, then the description, so typing "religijna" finds the room whose
   * description mentions it.
   */
  const hits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase()
    if (q.length < 2) return []
    const matches = (...fields: string[]) => fields.some((f) => f.toLowerCase().includes(q))

    const areaHits: SearchHit[] = (areas ?? [])
      .filter((a) => matches(a.name, a.description))
      .map((a) => ({
        key: `a-${a.id}`,
        kind: 'area' as const,
        id: a.id,
        name: a.name,
        building: a.building,
        floor: a.floor,
        detail: roomMeta(a).label,
      }))

    const panoHits: SearchHit[] = panoramas
      .filter((p) => matches(p.name, p.description))
      .map((p) => ({
        key: `p-${p.id}`,
        kind: 'panorama' as const,
        id: p.id,
        name: placeOf(p) ? `${placeOf(p)} (${p.name})` : p.name,
        building: p.building,
        floor: p.floor,
        detail: 'Widok 360',
      }))

    // Areas first: a described room answers "where is my form room" better than
    // a viewpoint that happens to share a word with it.
    return [...areaHits, ...panoHits].slice(0, 8)
  }, [query, areas, panoramas, placeOf])

  const openHit = useCallback((hit: SearchHit) => {
    setQuery('')
    setTourStep(null)
    if (hit.kind === 'panorama') {
      setSelected(null)
      openSphere(hit.id)
      return
    }
    const area = (areas ?? []).find((a) => a.id === hit.id)
    if (area) selectArea(area, { jump: true })
  }, [areas, openSphere, selectArea])

  const closeSphere = useCallback(() => {
    setOpen(null)
    setHotspots(null)
    setCalibrating(false)
    labelsFor.current = null
    setMobileView('map')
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
      setPanoramas((list) => list.map((p) => (p.id === id ? { ...p, northYaw } : p)))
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
      setMobileView('sphere')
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
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--gg-pink)]" />
        <GGMeta>Wczytywanie planu…</GGMeta>
      </div>
    )
  }

  const isEmpty = areas.length === 0 && panoramas.length === 0
  const viewpoint = selected ? viewpointFor(selected, panoramas) : null
  const showingSelected = Boolean(viewpoint && open?.id === viewpoint.panorama.id)

  /**
   * The Plan / Widok 360 switch, rendered in whichever of the two places is on
   * screen: under the controls while the plan is showing, and at the top of the
   * sphere sheet, which covers the page entirely.
   */
  const mobileTabs = (
    <div className="flex gap-2">
      {([['map', 'Plan'], ['sphere', 'Widok 360']] as const).map(([key, label]) => (
        <button
          key={key}
          type="button"
          onClick={() => setMobileView(key)}
          aria-pressed={mobileView === key}
          className={`flex-1 cursor-pointer border-[3px] border-[var(--gg-edge)] px-3 py-2.5 font-display text-[13px] uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] ${
            mobileView === key
              ? 'bg-[var(--gg-lime)] text-[#141118]'
              : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )

  return (
    <div className="relative min-h-screen overflow-hidden">
      <GGGrain className="absolute inset-0" colors={['#7B2FF2', '#B18FE0', '#22C9E0']} back="#140B20" intensity={0.35} />

      <div className="relative z-10 mx-auto flex max-w-[1440px] flex-col gap-3 px-3 py-3 sm:px-4 sm:py-4">
        {/* This page is outside the (app) shell, so it has no navbar and no
            mobile tab bar; without this row the only way back is the browser's
            own button, which on a phone is a swipe people do not always know. */}
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Link
            href="/"
            className="border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] no-underline shadow-[2px_2px_0_var(--gg-shadow)]"
          >
            ← GórkaGuesser
          </Link>
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="gg-tape hidden bg-[var(--gg-cyan)] text-[#141118] sm:inline-block">Eksploruj</span>
            <h1
              className="m-0 truncate font-display text-[clamp(1.25rem,4.2vw,1.9rem)] uppercase leading-none tracking-[1px] text-[var(--gg-ink)]"
              style={{ textShadow: '2px 2px 0 var(--gg-purple)' }}
            >
              Plan szkoły
            </h1>
          </div>
          {isAdmin && (
            <Link
              href="/admin/lern-map"
              className="border-2 border-dashed border-[var(--gg-sketch)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] no-underline hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
            >
              Edytuj mapę
            </Link>
          )}
        </header>

        {isEmpty ? (
          /* The honest empty state. The machinery ships before the Polish
             descriptions do, and pretending otherwise with fake pins would be
             worse than saying so. */
          <div className={`${CARD} mx-auto mt-6 max-w-[460px] -rotate-[0.4deg] text-center`}>
            <img src={ggArt('exploreSchool')} alt="" aria-hidden draggable={false} className="mx-auto w-[120px]" />
            <p className="m-0 mt-3 font-hand text-[24px] text-[var(--gg-muted)]">mapa się jeszcze tworzy</p>
            <GGMeta className="mt-1 block">Wkrótce opiszemy tu każdą salę</GGMeta>

            {isAdmin && (
              <Link
                href="/admin/lern-map"
                className="mt-4 inline-flex items-center gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3.5 py-2 font-display text-[13px] uppercase tracking-[1px] text-[#141118] no-underline shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-y-0.5"
              >
                Opisz sale w panelu admina →
              </Link>
            )}

            <Link href="/" className="mt-4 block font-mono text-[11px] text-[var(--gg-link)] no-underline">
              ← strona główna
            </Link>
          </div>
        ) : (
          <>
            {/* Search, and the tour. Search first, because "which room is 214"
                is the single most common reason anybody opens this page. */}
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1 sm:max-w-[560px]">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Szukaj sali, np. „bistro”, „psycholog”, „12”"
                  aria-label="Szukaj sali"
                  className="w-full rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-3.5 py-2.5 font-ui text-[14px] text-[var(--gg-ink)] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)] outline-none focus:border-[var(--gg-pink)]"
                />
                {hits.length > 0 && (
                  <div className="absolute inset-x-0 top-full z-40 mt-1 overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
                    {hits.map((hit) => (
                      <button
                        key={hit.key}
                        type="button"
                        onClick={() => openHit(hit)}
                        className="flex w-full cursor-pointer items-center gap-2 border-b-2 border-dashed border-[var(--gg-rule)] px-3 py-2 text-left last:border-b-0 hover:bg-[var(--gg-paper)]"
                      >
                        <span className="min-w-0 flex-1 truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">
                          {hit.name}
                        </span>
                        <span className="flex-none font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                          {hit.detail} · {floorLabel(hit.building as Building, hit.floor as Floor)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {tour.length > 0 && (
                <button
                  type="button"
                  onClick={startTour}
                  aria-label={`Zacznij wycieczkę po szkole: ${tour.length} przystanków`}
                  className="flex-none cursor-pointer whitespace-nowrap rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3 py-2.5 font-display text-[13px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5 sm:ml-auto sm:px-3.5 sm:text-[14px]"
                  style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
                >
                  ▸ <span className="sm:hidden">Wycieczka</span>
                  <span className="hidden sm:inline">Zacznij wycieczkę ({tour.length})</span>
                </button>
              )}
            </div>

            {/* Which panel a phone is looking at. Only while the plan is
                showing: the sphere is a sheet over the whole viewport, and it
                carries its own copy of this row as the way back. */}
            {openPanorama && mobileView === 'map' && <div className="lg:hidden">{mobileTabs}</div>}

            <div className={openPanorama ? 'grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]' : ''}>
              {openPanorama && open && (
                <div
                  className={
                    mobileView === 'sphere'
                      ? 'fixed inset-0 z-50 flex flex-col gap-2 bg-[var(--gg-deep)] p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:static lg:z-auto lg:order-last lg:block lg:bg-transparent lg:p-0 lg:pb-0'
                      : 'hidden lg:order-last lg:block'
                  }
                >
                  <div className="flex-none lg:hidden">{mobileTabs}</div>
                  <ExploreViewer
                    panorama={openPanorama}
                    arrivalYaw={open.arrivalYaw}
                    arrivalZoom={open.arrivalZoom}
                    hotspots={hotspots?.panoramaId === openPanorama.id ? hotspots.list : []}
                    neighbours={neighbours}
                    placeName={placeOf(openPanorama)}
                    nearby={roomsNear(openPanorama, areas).map((a) => a.name)}
                    onWalk={(id, from) => openSphere(id, { heading: from.heading, zoom: from.zoom })}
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
                      onPickOnPlan: () => setMobileView('map'),
                    } : undefined}
                    miniMap={FLOOR_MAP_IMAGES[openPanorama.building as Building]?.[openPanorama.floor as Floor]
                      ? {
                          src: FLOOR_MAP_IMAGES[openPanorama.building as Building]![openPanorama.floor as Floor]!,
                          onOpen: () => setMobileView('map'),
                        }
                      : undefined}
                    className="min-h-0 w-full flex-1 shadow-[0_0_0_3px_var(--gg-halo),6px_8px_0_var(--gg-shadow)] lg:h-[calc(100dvh-170px)] lg:min-h-[460px] lg:flex-none"
                  />
                </div>
              )}

              <div className={openPanorama && mobileView === 'sphere' ? 'hidden lg:block' : 'block'}>
                <div className="relative">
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
                    onSelectPanorama={(p) => openSphere(p.id)}
                    onPick={calibrating && openPanorama ? (x, y) => void pickDirection(x, y) : undefined}
                    hint={selected || calibrating ? undefined : 'Kropka = widok 360 · przeciągnij plan, kółko lub dwa palce: zoom'}
                    className={`w-full shadow-[0_0_0_3px_var(--gg-halo),6px_8px_0_var(--gg-shadow)] ${
                      // Below lg the plan fills what the header, the search row
                      // and (with a sphere open) the tabs leave of the screen.
                      openPanorama
                        ? 'h-[calc(100dvh-200px)] min-h-[340px] lg:h-[calc(100dvh-170px)] lg:min-h-[460px]'
                        : 'h-[calc(100dvh-150px)] min-h-[360px] lg:h-[calc(100dvh-170px)] lg:min-h-[520px]'
                    }`}
                  />

                  {/* Floors, the way a map app shows the levels of a building:
                      a column on the plan's edge, top floor on top. */}
                  <div className="absolute right-2 top-2 z-20 flex flex-col gap-1">
                    {AVAILABLE_BUILDINGS.length > 1 && AVAILABLE_BUILDINGS.map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setBuilding(b)}
                        aria-pressed={b === building}
                        className={`cursor-pointer border-2 border-[var(--gg-edge)] px-2 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] ${
                          b === building ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                    {[...FLOORS].reverse().map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setFloor(f)}
                        disabled={!floorsWithContent.has(f)}
                        aria-pressed={f === floor}
                        aria-label={`Piętro ${floorLabel(building, f)}`}
                        className={`h-8 w-10 cursor-pointer border-2 border-[var(--gg-edge)] font-mono text-[10px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] disabled:cursor-not-allowed disabled:opacity-35 sm:w-11 sm:text-[11px] ${
                          f === floor ? 'bg-[var(--gg-lime)] text-[#141118]' : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'
                        }`}
                      >
                        {floorLabel(building, f)}
                      </button>
                    ))}
                  </div>

                  {/* The picked room, on the plan rather than under it: the
                      card used to land below the fold, where nobody saw it. */}
                  {/* On a phone it is a sheet at the foot of the screen: the plan
                      runs to the bottom edge, and a card pinned to the plan's own
                      foot sat below the fold where nobody saw it. */}
                  {selected && !calibrating && (
                    <div className={`${CARD} fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 max-h-[46dvh] overflow-y-auto lg:absolute lg:inset-x-auto lg:bottom-2 lg:left-2 lg:z-20 lg:max-h-none lg:w-[min(360px,calc(100%-4.5rem))] lg:-rotate-[0.3deg] lg:overflow-visible`}>
                      <span
                        className="absolute -top-3 left-3 -rotate-2 border-2 border-[var(--gg-edge)] px-2.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[2px] shadow-[2px_2px_0_var(--gg-shadow)]"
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
                          className="h-8 w-8 flex-none cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] font-mono text-[11px] font-bold text-[var(--gg-ink)]"
                        >
                          ✕
                        </button>
                      </div>

                      {selected.description && (
                        <p className="m-0 mt-1.5 max-h-[6.5em] overflow-y-auto font-ui text-[13px] leading-snug text-[var(--gg-muted)]">
                          {selected.description}
                        </p>
                      )}

                      {viewpoint && !showingSelected && (
                        <button
                          type="button"
                          onClick={() => openSphere(viewpoint.panorama.id, { lookAt: { bearing: viewpoint.bearing, label: selected.name } })}
                          className="mt-2.5 cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]"
                        >
                          Zobacz w 360 →
                        </button>
                      )}
                      {showingSelected && (
                        <GGMeta className="mt-2 block">Widok 360 obok pokazuje tę salę</GGMeta>
                      )}

                      {tourStep !== null && (
                        <div className="mt-3 flex items-center justify-between gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-2.5">
                          <button
                            type="button"
                            disabled={tourStep === 0}
                            onClick={() => goToStep(Math.max(0, tourStep - 1))}
                            className="cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] disabled:opacity-40"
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
                              className="cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118]"
                            >
                              Dalej →
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setTourStep(null)}
                              className="cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118]"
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

            {/* Every room on this floor by name: the other way to pick one,
                for a reader who does not know where on the drawing to look. */}
            {roomsHere.length > 0 && (
              <section aria-label={`Sale: ${floorLabel(building, floor)}`} className="flex flex-col gap-1.5">
                <GGMeta>Sale na piętrze {floorLabel(building, floor)}</GGMeta>
                <div className="flex flex-wrap gap-1.5">
                  {roomsHere.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => { setTourStep(null); selectArea(a, { jump: true }) }}
                      aria-pressed={selected?.id === a.id}
                      className={`flex cursor-pointer items-center gap-1.5 border-2 px-2.5 py-1.5 font-ui text-[12px] font-bold shadow-[2px_2px_0_var(--gg-shadow)] ${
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
        )}
      </div>
    </div>
  )
}
