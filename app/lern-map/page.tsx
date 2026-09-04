'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import { useSession } from 'next-auth/react'
import { ggArt } from '@/lib/ggAssets'
import { GGGrain, GGMeta, GGSticker } from '@/components/gg'
import AreaMap from '@/features/explore/AreaMap'
import ExploreViewer from '@/features/explore/ExploreViewer'
import {
  ROOM_TYPE_META,
  type ExploreNeighbourDTO,
  type ExplorePanoramaDTO,
  type MapAreaDTO,
  type PanoramaHotspotDTO,
  type RoomType,
} from '@/lib/mapAreas'
import { AVAILABLE_BUILDINGS, FLOORS, floorLabel, type Building, type Floor } from '@/lib/constants'

/* eslint-disable @next/next/no-img-element -- flat design art from /public at a
   fixed size; the optimiser adds a request per sticker for no benefit. */

/**
 * Eksploruj — the school map, for people who do not know the school yet.
 *
 * Public on purpose: the audience is a new student who has not signed up and is
 * trying to find their form room. `/lern-map` and `/api/lern-map` are both in
 * `PUBLIC_PATHS` (proxy.ts).
 *
 * Two layers over one floor plan:
 *   areas       described rooms, as circles or boxes
 *   panoramas   the 360s you can stand in, as pins
 *
 * Tapping a pin opens the sphere beside the map and you walk from there, the way
 * a map app works. Tapping an area shows its card, and opens its sphere too when
 * one is linked.
 *
 * Three modes over the same data:
 *   browse   tap something, read what it is
 *   tour     walk the areas in `orderIndex` order, one at a time
 *   search   type a room name and go straight there
 *
 * The tour is an ordering over `MapArea`, not a second data model — so writing
 * a tour is reordering the list you already wrote.
 */

const CARD =
  'relative rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-4 shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]'

interface PanoramaDetail {
  panorama: ExplorePanoramaDTO
  hotspots: PanoramaHotspotDTO[]
  neighbours: ExploreNeighbourDTO[]
}

/**
 * Which of the two panels a phone is showing.
 *
 * On a wide screen the plan and the sphere sit side by side and this is ignored.
 * Stacked on a phone they were 62vh each with the second one entirely below the
 * fold: you tapped a pin, the sphere opened, and the plan you were reading
 * vanished under it. One at a time, switched by a tab, is the version that fits
 * on the device this is used on — standing in a corridor, one-handed.
 *
 * The sphere half is a sheet over the whole viewport rather than a box in the
 * page flow. In the flow it began below the back row, the title, the search box,
 * the floor chips and the tabs — about 380px on a 390px-wide phone — so a 68vh
 * sphere hung off the bottom of the screen, and the walk arrows along its foot,
 * which are how you get to the next room, were never on it. `fixed` also takes
 * the mobile URL bar out of the sum: `vh` counts the space behind it, `fixed`
 * does not.
 */
type MobileView = 'map' | 'sphere'

/** One row of the search dropdown — an area or a 360, unified. */
interface SearchHit {
  key: string
  kind: 'area' | 'panorama'
  id: number
  name: string
  building: string
  floor: number
  detail: string
}

export default function LernMapPage() {
  const [areas, setAreas] = useState<MapAreaDTO[] | null>(null)
  const [panoramas, setPanoramas] = useState<ExplorePanoramaDTO[]>([])
  const [building, setBuilding] = useState<Building>(AVAILABLE_BUILDINGS[0])
  const [floor, setFloor] = useState<Floor>(1)
  const [selected, setSelected] = useState<MapAreaDTO | null>(null)
  /* An area asked for by name, which the map then scrolls into view. Cleared
     by a click on the map itself: something you clicked is already in view,
     and yanking it into the middle would move the plan under the cursor. */
  const [jumpId, setJumpId] = useState<number | null>(null)
  const [tourStep, setTourStep] = useState<number | null>(null)
  const [query, setQuery] = useState('')
  const [detail, setDetail] = useState<PanoramaDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [mobileView, setMobileView] = useState<MobileView>('map')

  /* The page is public, so most visitors have no session at all. An admin
     looking at the empty state should not have to remember where the editor
     lives — this is the only place it is obvious that the map needs writing. */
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

  /**
   * Open a 360.
   *
   * Also moves the plan to that floor, so the pin you are standing on is the pin
   * you can see — walking two floors up through the arrows and leaving the map
   * behind would be disorienting.
   */
  const openPanorama = useCallback(async (id: number) => {
    setDetailLoading(true)
    try {
      const res = await fetch(`/api/lern-map/panorama/${id}`)
      if (!res.ok) return
      const d: PanoramaDetail = await res.json()
      setDetail(d)
      setBuilding(d.panorama.building as Building)
      setFloor(d.panorama.floor as Floor)
      // Opening a 360 is a request to look at it. Done here rather than in an
      // effect on `detail`, which this repo lints as an error.
      setMobileView('sphere')
    } catch {
      /* leave whatever was open — a failed walk should not blank the screen */
    } finally {
      setDetailLoading(false)
    }
  }, [])

  /** The tour, in author order. */
  const tour = useMemo(() => areas ?? [], [areas])
  const tourArea = tourStep !== null ? tour[tourStep] : null

  /* Moving the tour moves the map. Done here rather than in an effect on
     `tourStep`: this repo lints `react-hooks/set-state-in-effect` as an error,
     and an effect would also mean a render where the card shows the new stop
     while the map still shows the old floor. */
  const goToStep = useCallback(
    (index: number) => {
      const area = tour[index]
      if (!area) return
      setTourStep(index)
      setBuilding(area.building as Building)
      setFloor(area.floor as Floor)
      setSelected(area)
      if (area.panoramaId) void openPanorama(area.panoramaId)
    },
    [tour, openPanorama],
  )

  const startTour = useCallback(() => {
    if (tour.length === 0) return
    goToStep(0)
  }, [tour.length, goToStep])

  const selectArea = useCallback((a: MapAreaDTO, jump = false) => {
    setSelected(a)
    setJumpId(jump ? a.id : null)
    setTourStep(null)
    if (a.panoramaId) void openPanorama(a.panoramaId)
  }, [openPanorama])

  const floorsWithContent = useMemo(() => {
    const set = new Set<number>()
    for (const a of areas ?? []) if (a.building === building) set.add(a.floor)
    for (const p of panoramas) if (p.building === building) set.add(p.floor)
    return set
  }, [areas, panoramas, building])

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
        detail: (ROOM_TYPE_META[a.roomType as RoomType] ?? ROOM_TYPE_META.other).label,
      }))

    const panoHits: SearchHit[] = panoramas
      .filter((p) => matches(p.name, p.description))
      .map((p) => ({
        key: `p-${p.id}`,
        kind: 'panorama' as const,
        id: p.id,
        name: p.name,
        building: p.building,
        floor: p.floor,
        detail: 'Widok 360',
      }))

    // Areas first: a described room answers "where is my form room" better than
    // a viewpoint that happens to share a word with it.
    return [...areaHits, ...panoHits].slice(0, 8)
  }, [query, areas, panoramas])

  const openHit = useCallback((hit: SearchHit) => {
    setQuery('')
    setBuilding(hit.building as Building)
    setFloor(hit.floor as Floor)
    if (hit.kind === 'panorama') {
      void openPanorama(hit.id)
      setSelected(null)
      return
    }
    const area = (areas ?? []).find((a) => a.id === hit.id)
    if (area) selectArea(area, true)
  }, [areas, openPanorama, selectArea])

  /* ── Admin: authoring labels from inside the sphere ──────────────────────── */

  const addHotspot = useCallback(async (spot: {
    yaw: number; pitch: number; name: string; description: string; roomType: RoomType
  }) => {
    if (!detail) return
    const res = await fetch(`/api/admin/panoramas/${detail.panorama.id}/hotspots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(spot),
    })
    if (res.ok) await openPanorama(detail.panorama.id)
  }, [detail, openPanorama])

  const deleteHotspot = useCallback(async (id: number) => {
    if (!detail) return
    const res = await fetch(`/api/admin/panoramas/${detail.panorama.id}/hotspots`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    if (res.ok) await openPanorama(detail.panorama.id)
  }, [detail, openPanorama])

  if (areas === null) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--gg-pink)]" />
        <GGMeta>Wczytywanie planu…</GGMeta>
      </div>
    )
  }

  const isEmpty = areas.length === 0 && panoramas.length === 0

  /**
   * The Plan / Widok 360 switch, rendered in whichever of the two places is on
   * screen: under the controls while the plan is showing, and at the top of the
   * sphere sheet, which covers the page entirely.
   *
   * The unselected half used to be `bg-[var(--gg-paper)] opacity-70` with the
   * label pinned to `#141118` — in the dark theme paper *is* #150f21, so the
   * button rendered as one flat block with no readable text on it. The two
   * states now follow the same rule as the floor chips above: an accent with
   * dark ink when it is on, card with the theme's own ink when it is not.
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
      <GGSticker art="exploreCompass" rotate={-8} float={4} className="absolute right-[5%] top-[6%] hidden w-[92px] lg:block" />

      <div className="relative z-10 mx-auto flex max-w-[1240px] flex-col gap-3 px-3 py-4 sm:gap-4 sm:px-4 sm:py-8">
        {/* This page is outside the (app) shell, so it has no navbar and no
            mobile tab bar — without this row the only way back is the browser's
            own button, which on a phone is a swipe people do not always know. */}
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/"
            className="border-2 border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] no-underline shadow-[2px_2px_0_var(--gg-shadow)]"
          >
            ← GórkaGuesser
          </Link>
          {isAdmin && (
            <Link
              href="/admin/lern-map"
              className="border-2 border-dashed border-[var(--gg-sketch)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] no-underline hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
            >
              Edytuj mapę
            </Link>
          )}
        </div>

        <header className="flex flex-col items-center gap-1 text-center sm:gap-1.5">
          <span className="gg-tape bg-[var(--gg-cyan)] text-[#141118]">Eksploruj</span>
          <h1
            className="m-0 font-display text-[clamp(1.5rem,6vw,2.8rem)] uppercase leading-none tracking-[1px] text-[var(--gg-ink)]"
            style={{ textShadow: '3px 3px 0 var(--gg-purple)' }}
          >
            Plan szkoły
          </h1>
          <p className="m-0 max-w-[52ch] font-ui text-[13px] text-[var(--gg-muted)] sm:text-[14px]">
            Nowy w Górce? Kliknij salę lub pinezkę na planie albo wpisz numer sali, żeby zobaczyć, gdzie to jest.
          </p>
        </header>

        {isEmpty ? (
          /* The honest empty state. The machinery ships before the Polish
             descriptions do, and pretending otherwise with fake pins would be
             worse than saying so. */
          <div className={`${CARD} mx-auto max-w-[460px] -rotate-[0.4deg] text-center`}>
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
            {/* Search. Above the controls, because "which room is 214" is the
                single most common reason anybody opens this page. */}
            <div className="relative mx-auto w-full max-w-[520px]">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Szukaj sali — np. „12”, „biblioteka”, „religijna”"
                aria-label="Szukaj sali"
                className="w-full rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-3.5 py-2.5 font-ui text-[14px] text-[var(--gg-ink)] shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)] outline-none focus:border-[var(--gg-pink)]"
              />
              {hits.length > 0 && (
                <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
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

            {/* One scrolling row rather than a wrapping block: on a phone the
                floor buttons used to reflow onto three lines and push the plan
                itself off the screen. Targets are 36px tall for a thumb. */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="-mx-1 flex max-w-full gap-1.5 overflow-x-auto px-1 py-0.5">
                {AVAILABLE_BUILDINGS.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBuilding(b)}
                    className={`flex-none cursor-pointer border-2 border-[var(--gg-edge)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] ${
                      b === building
                        ? 'bg-[var(--gg-yellow)] text-[#141118]'
                        : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'
                    }`}
                  >
                    {b}
                  </button>
                ))}
                {FLOORS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFloor(f)}
                    disabled={!floorsWithContent.has(f)}
                    className={`flex-none cursor-pointer border-2 border-[var(--gg-edge)] px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[1px] disabled:cursor-not-allowed disabled:opacity-35 ${
                      f === floor
                        ? 'bg-[var(--gg-lime)] text-[#141118]'
                        : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'
                    }`}
                  >
                    {floorLabel(building, f)}
                  </button>
                ))}
              </div>

              {tour.length > 0 && (
                <button
                  type="button"
                  onClick={startTour}
                  className="w-full cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3.5 py-2.5 font-display text-[14px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-y-0.5 sm:w-auto"
                  style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
                >
                  ▸ Zacznij wycieczkę ({tour.length})
                </button>
              )}
            </div>

            {/* Which panel a phone is looking at. Only rendered while the plan
                is showing: the sphere is a sheet over the whole viewport, and
                it carries its own copy of this row as the way back. */}
            {detail && mobileView === 'map' && <div className="lg:hidden">{mobileTabs}</div>}

            {/* Map and sphere side by side once something is open — one at a
                time below `lg`, chosen by the tabs above. */}
            <div className={detail ? 'grid gap-4 lg:grid-cols-2' : ''}>
              {detail && (
                <div
                  className={
                    mobileView === 'sphere'
                      ? /* On a phone the sphere takes the whole viewport.
                           Wedged into the page flow it started roughly 380px
                           down — under the back row, the title, the search box,
                           the floor chips and the tabs — so 68vh of sphere ran
                           off the bottom of the screen and the walk arrows along
                           its foot were never visible. `fixed inset-0` measures
                           against the visible viewport, which is also what makes
                           the mobile URL bar stop counting against it. */
                        'fixed inset-0 z-50 flex flex-col gap-2 bg-[var(--gg-deep)] p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:static lg:z-auto lg:order-last lg:block lg:bg-transparent lg:p-0 lg:pb-0'
                      : 'hidden lg:order-last lg:block'
                  }
                >
                  <div className="flex-none lg:hidden">{mobileTabs}</div>
                  <ExploreViewer
                    panorama={detail.panorama}
                    hotspots={detail.hotspots}
                    neighbours={detail.neighbours}
                    onWalk={(id) => void openPanorama(id)}
                    onClose={() => setDetail(null)}
                    onAddHotspot={isAdmin ? addHotspot : undefined}
                    onDeleteHotspot={isAdmin ? deleteHotspot : undefined}
                    className="min-h-0 w-full flex-1 shadow-[0_0_0_3px_var(--gg-halo),6px_8px_0_var(--gg-shadow)] lg:h-[min(62vh,560px)] lg:flex-none"
                  />
                  {detailLoading && <GGMeta className="mt-1 flex-none">Wczytywanie…</GGMeta>}
                </div>
              )}

              <div className={detail && mobileView === 'sphere' ? 'hidden lg:block' : 'block'}>
                <AreaMap
                  building={building}
                  floor={floor}
                  areas={areas}
                  panoramas={panoramas}
                  selectedId={selected?.id ?? null}
                  focusId={tourArea?.id ?? jumpId}
                  selectedPanoramaId={detail?.panorama.id ?? null}
                  onSelect={(a) => selectArea(a)}
                  onSelectPanorama={(p) => void openPanorama(p.id)}
                  hint="Przeciągnij plan · kółko lub dwa palce: zoom"

                  className="h-[min(68vh,620px)] w-full shadow-[0_0_0_3px_var(--gg-halo),6px_8px_0_var(--gg-shadow)] lg:h-[min(62vh,560px)]"
                />
              </div>
            </div>

            {selected && (
              <div className={`${CARD} -rotate-[0.3deg]`}>
                <span
                  className="absolute -top-3 left-3 -rotate-2 border-2 border-[var(--gg-edge)] px-2.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[2px] shadow-[2px_2px_0_var(--gg-shadow)]"
                  style={{
                    background: (ROOM_TYPE_META[selected.roomType as RoomType] ?? ROOM_TYPE_META.other).colour,
                    color: (ROOM_TYPE_META[selected.roomType as RoomType] ?? ROOM_TYPE_META.other).ink,
                  }}
                >
                  {(ROOM_TYPE_META[selected.roomType as RoomType] ?? ROOM_TYPE_META.other).label}
                </span>

                <div className="flex items-start justify-between gap-3 pt-1.5">
                  <div className="min-w-0">
                    <p className="m-0 font-display text-[19px] uppercase tracking-[1px] text-[var(--gg-ink)]">
                      {selected.name}
                    </p>
                    <GGMeta className="mt-0.5 block">
                      {selected.building} · {floorLabel(selected.building as Building, selected.floor as Floor)}
                    </GGMeta>
                  </div>
                  {tourStep !== null && (
                    <span className="shrink-0 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
                      {tourStep + 1} / {tour.length}
                    </span>
                  )}
                </div>

                {selected.description && (
                  <p className="m-0 mt-2 font-ui text-[14px] leading-snug text-[var(--gg-muted)]">
                    {selected.description}
                  </p>
                )}

                {selected.panoramaId && !detail && (
                  <button
                    type="button"
                    onClick={() => void openPanorama(selected.panoramaId!)}
                    className="mt-3 cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]"
                  >
                    Zobacz w 360 →
                  </button>
                )}

                {tourStep !== null && (
                  <div className="mt-3 flex items-center justify-between gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-3">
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
          </>
        )}
      </div>
    </div>
  )
}
