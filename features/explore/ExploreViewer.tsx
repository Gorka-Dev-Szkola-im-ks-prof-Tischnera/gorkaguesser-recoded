'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MarkersPlugin, type MarkerConfig } from '@photo-sphere-viewer/markers-plugin'
import '@photo-sphere-viewer/markers-plugin/index.css'
import PanoramaViewer, { type PanoramaInstance } from '@/features/game/PanoramaViewer'
import FloorArrows, { type FloorArrow } from '@/features/explore/FloorArrows'
import ViewCone from '@/features/explore/ViewCone'
import type { CameraStore } from '@/features/explore/cameraStore'
import { GGMeta } from '@/components/gg'
import { ggIcon } from '@/lib/ggAssets'
import { useReducedMotion } from '@/lib/reducedMotion'
import { useAccessibility } from '@/components/AccessibilityProvider'
import {
  ROOM_TYPES,
  ROOM_TYPE_META,
  angleDelta,
  yawForBearing,
  type ExploreNeighbourDTO,
  type ExplorePanoramaDTO,
  type PanoramaHotspotDTO,
  type RoomType,
} from '@/lib/mapAreas'
import { MAP_PIXELS_PER_METER, floorLabel, type Building, type Floor } from '@/lib/constants'

/* eslint-disable @next/next/no-img-element -- flat design art from /public at a
   fixed size; the optimiser adds a request per glyph for no benefit. */

/**
 * Standing inside a 360, the way Street View does it.
 *
 *   header    the room you are in, as the plan names it
 *   arrows    chevrons on the floor, one per place you can walk to
 *   labels    what an admin wrote on the walls, anchored to a direction
 *
 * ── Walking ────────────────────────────────────────────────────────────────
 * Clicking an arrow, or the floor in its direction, turns the camera to it and
 * steps in a little, then the next sphere fades in on the same viewer facing
 * the way you were walking. The viewer is never rebuilt between steps (see
 * `swapTransitionMs` on PanoramaViewer), so there is no loading wall between
 * two photos and the walk keeps its heading.
 *
 * ── Why the arrows need a calibrated panorama ──────────────────────────────
 * An arrow lies at `northYaw + bearing`, and only a panorama whose `northYaw`
 * is known can say where on its floor "towards the bistro" is. An uncalibrated
 * one gets the plain list instead, with its arrows drawn as on the plan, and an
 * admin gets the button that calibrates it in two clicks.
 *
 * ── Why it wraps PanoramaViewer instead of replacing it ────────────────────
 * `features/game/PanoramaViewer.tsx` already owns the parts that are easy to get
 * wrong: the dynamic import that keeps three.js out of the server bundle, the
 * double `autoSize()` that stops the sphere being letterboxed inside a flex
 * parent, the ResizeObserver, the retry card. The markers plugin is passed in
 * as a prop, so the game, which does not use labels, never loads it.
 */

export interface ExploreViewerProps {
  panorama: ExplorePanoramaDTO
  /** Sphere yaw to face when this panorama is opened or walked into. */
  arrivalYaw: number
  /** Zoom level to settle at after a step, so a walk does not keep zooming in. */
  arrivalZoom?: number
  hotspots: PanoramaHotspotDTO[]
  neighbours: ExploreNeighbourDTO[]
  /** The room the panorama stands in, if the plan says. */
  placeName: string | null
  /** Rooms right next to it, for a 360 taken in a corridor. */
  nearby?: string[]
  onWalk: (panoramaId: number, from: { heading: number | null; zoom: number | null }) => void
  onClose?: () => void
  /** The plan's view cone listens here. */
  camera: CameraStore
  /**
   * Turn to the label with this name once the labels arrive. How a room picked
   * on the plan is shown in a sphere that has no `northYaw` to aim with.
   */
  lookAtLabel?: string | null
  /** Admin only — placing a label. Absent for everyone else. */
  onAddHotspot?: (spot: { yaw: number; pitch: number; name: string; description: string; roomType: RoomType }) => Promise<void>
  onDeleteHotspot?: (id: number) => Promise<void>
  /** Admin only: setting which way the photo faces. */
  calibration?: {
    active: boolean
    saving: boolean
    onToggle: () => void
    /** Turn the saved direction by this many radians. */
    onNudge: (delta: number) => void
    /** Phone layout: bring the plan up for the click. */
    onPickOnPlan?: () => void
  }
  /** A small plan in the corner, for the phone layout where the real one is a tab away. */
  miniMap?: { src: string; onOpen: () => void }
  className?: string
}

/** Draft state while an admin is typing a label. */
interface HotspotDraft {
  yaw: number
  pitch: number
  name: string
  description: string
  roomType: RoomType
}

const FIELD =
  'w-full border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1.5 font-ui text-[13px] text-[var(--gg-ink)] outline-none focus:border-[var(--gg-pink)]'
/**
 * No colour here on purpose. This used to pin the label to `#141118`, which is
 * unreadable on the one button that sits on `--gg-paper`: in the dark theme
 * that token is #150f21, so the button was a flat block with no visible text.
 * Every caller now states its own background and the ink that goes with it.
 */
const BTN =
  'cursor-pointer border-2 border-[var(--gg-edge)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] disabled:cursor-not-allowed disabled:opacity-50'

/** Clicking the floor within this of an arrow walks along it. */
const FLOOR_CLICK_REACH = (34 * Math.PI) / 180
/** Below this pitch a click is on the floor rather than on a wall. */
const FLOOR_PITCH = -0.14
/** How long the turn towards an arrow takes, and the fade into the next sphere. */
const TURN_MS = 380
const FADE_MS = 520
/** How far a step zooms in before the next sphere fades in. */
const STEP_ZOOM = 14

/** Lowercased and stripped of Polish diacritics, so "Stołówka" finds "STOLOWKA". */
function normName(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l')
    .replace(/\s+/g, ' ')
    .trim()
}

/** The marker bubble, as an HTML string — this is what the plugin renders. */
function markerHtml(spot: PanoramaHotspotDTO): string {
  const meta = ROOM_TYPE_META[spot.roomType] ?? ROOM_TYPE_META.other
  // Escaped because a room name is admin-written free text and this is innerHTML.
  const safe = spot.name.replace(/[&<>"]/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)
  return (
    `<span style="display:flex;flex-direction:column;align-items:center;">` +
    `<span style="` +
    `display:inline-block;white-space:nowrap;padding:3px 8px;` +
    `border:2px solid var(--gg-edge,#140B20);border-radius:3px;` +
    `background:${meta.colour};color:${meta.ink};` +
    `font-family:var(--font-mono,monospace);font-size:10px;font-weight:700;` +
    `letter-spacing:1px;text-transform:uppercase;` +
    `box-shadow:2px 2px 0 rgb(0 0 0 / 0.45);"` +
    `>${safe}</span>` +
    // A stem down to the spot, so the label reads as pinned to a door rather than floating.
    `<span style="display:block;width:2px;height:12px;background:var(--gg-edge,#140B20);"></span>` +
    `<span style="display:block;width:8px;height:8px;border-radius:50%;border:2px solid var(--gg-edge,#140B20);background:${meta.colour};"></span>` +
    `</span>`
  )
}

export default function ExploreViewer({
  panorama,
  arrivalYaw,
  arrivalZoom,
  hotspots,
  neighbours,
  placeName,
  nearby = [],
  onWalk,
  onClose,
  camera,
  lookAtLabel = null,
  onAddHotspot,
  onDeleteHotspot,
  calibration,
  miniMap,
  className = '',
}: ExploreViewerProps) {
  const viewerRef = useRef<PanoramaInstance | null>(null)
  const [viewer, setViewer] = useState<PanoramaInstance | null>(null)
  const [placing, setPlacing] = useState(false)
  const [draft, setDraft] = useState<HotspotDraft | null>(null)
  const [saving, setSaving] = useState(false)
  const [selected, setSelected] = useState<PanoramaHotspotDTO | null>(null)
  /** The neighbour being walked to, from the click until the next sphere has faded in. */
  const [walkingTo, setWalkingTo] = useState<number | null>(null)
  /**
   * The panorama whose photo is actually on screen. It trails `panorama` for as
   * long as the next file takes to load and fade in, whether that is a step or
   * a jump from the plan, and until it catches up nothing that belongs to the
   * new sphere is drawn: its arrows and labels are placed in its yaw, and the
   * camera is still looking at the old one.
   */
  const [shownId, setShownId] = useState<number | null>(null)
  const settled = shownId === panorama.id
  const currentRef = useRef({ id: panorama.id, url: panorama.imageUrl })
  useEffect(() => { currentRef.current = { id: panorama.id, url: panorama.imageUrl } }, [panorama.id, panorama.imageUrl])

  const calibrated = panorama.northYaw !== null
  // The turn, the lean and the fade are driven from JS, so CSS cannot still
  // them: ask both the OS and the in-app "mniej ruchu" switch directly.
  const osReduced = useReducedMotion()
  const { settings: a11y } = useAccessibility()
  const reduced = osReduced || a11y.reduceMotion

  // Referentially stable, or PanoramaViewer's init effect would tear the sphere
  // down on every render — see the `plugins` prop's note.
  const plugins = useMemo(() => [MarkersPlugin], [])

  const markers = useCallback((v: PanoramaInstance) => v.getPlugin?.<MarkersPlugin>(MarkersPlugin) ?? null, [])

  /** The arrows, in this sphere's own yaw. Empty until it is calibrated. */
  const arrows = useMemo<FloorArrow[]>(() => {
    if (panorama.northYaw === null) return []
    const northYaw = panorama.northYaw
    return neighbours.map((n) => ({
      id: n.id,
      yaw: yawForBearing(northYaw, n.bearing),
      label: n.place ?? n.name,
      meters: Math.max(1, Math.round(n.distance / MAP_PIXELS_PER_METER)),
    }))
  }, [neighbours, panorama.northYaw])

  /** Repaint every label. Cheap: there are a handful per sphere. */
  const drawMarkers = useCallback(() => {
    const plugin = viewerRef.current ? markers(viewerRef.current) : null
    if (!plugin) return
    plugin.clearMarkers()
    // Mid-step the camera still faces the old photo, and a label placed now
    // would hang on the wrong wall until the fade ends.
    if (!settled) return
    for (const spot of hotspots) {
      plugin.addMarker({
        id: `hotspot-${spot.id}`,
        position: { yaw: spot.yaw, pitch: spot.pitch },
        html: markerHtml(spot),
        anchor: 'bottom center',
        tooltip: spot.description || undefined,
        style: { cursor: 'pointer' },
      } as MarkerConfig)
    }
  }, [hotspots, markers, settled])

  /** Tell the plan where the camera points, for its view cone. */
  const publishCamera = useCallback(() => {
    const v = viewerRef.current
    if (!v) return
    try {
      const { yaw, pitch } = v.getPosition()
      const state = (v as unknown as { state?: { hFov?: number } }).state
      const hFov = ((state?.hFov ?? 80) * Math.PI) / 180
      // Tagged with the photo on screen, not the one asked for: until they are
      // the same, the plan's cone has no business turning.
      if (shownId !== null) camera.set({ panoramaId: shownId, yaw, pitch, hFov })
    } catch { /* torn down mid-frame */ }
  }, [camera, shownId])

  const handleReady = useCallback((v: PanoramaInstance) => {
    viewerRef.current = v
    setViewer(v)
    // A first build (or a retry) is built on the latest panorama, so that is the one on screen.
    setShownId(currentRef.current.id)
  }, [])

  // Redraw when the labels change: a new one saved, or a step to another sphere.
  useEffect(() => { drawMarkers() }, [drawMarkers])

  // The view cone on the plan follows the camera.
  useEffect(() => {
    if (!viewer) return
    publishCamera()
    viewer.addEventListener('position-updated', publishCamera)
    viewer.addEventListener('zoom-updated', publishCamera)
    return () => {
      viewer.removeEventListener('position-updated', publishCamera)
      viewer.removeEventListener('zoom-updated', publishCamera)
    }
  }, [viewer, publishCamera])

  // Closing the sphere takes the cone off the plan with it.
  useEffect(() => () => camera.set(null), [camera])

  /* A room picked on the plan, in a sphere that cannot aim by `northYaw`: turn
     to the label that carries its name, once the labels are in. Once per
     panorama, so looking around afterwards is not undone by a re-render. */
  const lookedAt = useRef<string | null>(null)
  useEffect(() => {
    const v = viewerRef.current
    if (!v || !lookAtLabel || !settled) return
    const key = `${panorama.id}:${lookAtLabel}`
    if (lookedAt.current === key) return
    const want = normName(lookAtLabel)
    const spot = hotspots.find((h) => normName(h.name) === want)
    if (!spot) return
    lookedAt.current = key
    try {
      const target = { yaw: spot.yaw, pitch: Math.max(-0.2, Math.min(0.2, spot.pitch)) }
      if (reduced) v.rotate(target)
      else v.animate({ ...target, speed: 700 })
    } catch { /* torn down */ }
  }, [hotspots, lookAtLabel, panorama.id, settled, viewer, reduced])

  /** One step: turn to the arrow, lean in, hand over to the next sphere. */
  const walk = useCallback(async (id: number) => {
    const v = viewerRef.current
    const n = neighbours.find((x) => x.id === id)
    if (!n || walkingTo !== null) return
    setSelected(null)
    setPlacing(false)
    setWalkingTo(id)
    let zoom: number | null = null
    try { zoom = v?.getZoomLevel() ?? null } catch { /* not ready */ }
    if (v && panorama.northYaw !== null && !reduced) {
      const yaw = yawForBearing(panorama.northYaw, n.bearing)
      try {
        const pitch = Math.max(-0.35, Math.min(0.05, v.getPosition().pitch))
        await v.animate({ yaw, pitch, zoom: Math.min(100, (zoom ?? 50) + STEP_ZOOM), speed: TURN_MS })
      } catch { /* a grab mid-turn cancels it; walk anyway */ }
    }
    onWalk(id, { heading: n.bearing, zoom })
  }, [neighbours, walkingTo, panorama.northYaw, onWalk, reduced])

  const preload = useCallback((id: number) => {
    const v = viewerRef.current
    const target = neighbours.find((n) => n.id === id)
    if (!v || !target?.imageUrl) return
    // Nothing waits on this: a failed warm-up just means the walk loads it itself.
    void v.textureLoader?.preloadPanorama?.(target.imageUrl)?.catch(() => {})
  }, [neighbours])

  /* Clicking the sphere. Placing a label: open the draft at the exact spot.
     Otherwise a click on the floor walks the way it points, the way Street View
     lets you click where you want to go. */
  useEffect(() => {
    if (!viewer) return
    const onClick = (e: never) => {
      const data = (e as unknown as { data?: { yaw?: number; pitch?: number; rightclick?: boolean; target?: HTMLElement } }).data
      if (!data || typeof data.yaw !== 'number' || data.rightclick) return
      if (placing && onAddHotspot) {
        setDraft({ yaw: data.yaw, pitch: data.pitch ?? 0, name: '', description: '', roomType: 'classroom' })
        setPlacing(false)
        return
      }
      if (placing || calibration?.active || data.target?.closest?.('.psv-marker')) return
      if ((data.pitch ?? 0) > FLOOR_PITCH || arrows.length === 0) return
      let best: FloorArrow | null = null
      let bestDelta = FLOOR_CLICK_REACH
      for (const a of arrows) {
        const d = Math.abs(angleDelta(data.yaw, a.yaw))
        if (d < bestDelta) {
          best = a
          bestDelta = d
        }
      }
      if (best) void walk(best.id)
    }
    const onSelect = (e: never) => {
      const id = (e as unknown as { marker?: { id?: string } }).marker?.id
      const found = hotspots.find((h) => `hotspot-${h.id}` === id)
      if (found) setSelected(found)
    }
    viewer.addEventListener('click', onClick)
    viewer.addEventListener('select-marker', onSelect)
    return () => {
      viewer.removeEventListener('click', onClick)
      viewer.removeEventListener('select-marker', onSelect)
    }
  }, [viewer, placing, onAddHotspot, hotspots, arrows, walk, calibration?.active])

  /** The next photo is in: it is now the one on screen. */
  const finishStep = useCallback((path: string) => {
    setWalkingTo(null)
    if (path === currentRef.current.url) setShownId(currentRef.current.id)
  }, [])
  const stepFailed = useCallback(() => setWalkingTo(null), [])

  async function saveDraft() {
    if (!draft || !onAddHotspot || !draft.name.trim()) return
    setSaving(true)
    try {
      await onAddHotspot(draft)
      setDraft(null)
    } finally {
      setSaving(false)
    }
  }

  const floorName = floorLabel(panorama.building as Building, panorama.floor as Floor)
  const title = placeName ?? panorama.name

  return (
    <div className={`relative flex flex-col overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[#1B1524] ${className}`}>
      {/* Header: where you are standing. Above the sphere rather than floating
          on it, so a long description never covers the view. */}
      <div className="flex flex-none items-start gap-2 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="m-0 truncate font-display text-[16px] uppercase tracking-[1px] text-white">
            {title}
          </p>
          <p className="m-0 mt-0.5 truncate font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#9587AE]">
            {placeName ? `${panorama.name} · ` : ''}{panorama.building} · {floorName}
            {!placeName && nearby.length > 0 ? ` · obok: ${nearby.join(', ')}` : ''}
          </p>
          {panorama.description && (
            <p className="m-0 mt-1 line-clamp-2 font-ui text-[12px] leading-snug text-[#B7A8C9]">
              {panorama.description}
            </p>
          )}
        </div>
        {calibration && (
          <button
            type="button"
            onClick={calibration.onToggle}
            aria-pressed={calibration.active}
            title="Ustaw, w którą stronę planu patrzy to zdjęcie"
            className={`${BTN} mt-0.5 flex-none px-2 ${calibration.active ? 'bg-[var(--gg-yellow)] text-[#141118]' : calibrated ? 'bg-[var(--gg-card)] text-[var(--gg-ink)]' : 'bg-[var(--gg-pink)] text-white'}`}
          >
            {calibration.active ? 'Gotowe' : calibrated ? 'Kierunek' : 'Ustaw kierunek'}
          </button>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij podgląd"
            className="h-9 w-9 flex-none cursor-pointer border-2 border-[var(--gg-sketch)] bg-transparent font-mono text-[13px] font-bold text-[#C2B2D8] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)] sm:h-7 sm:w-7 sm:text-[11px]"
          >
            ✕
          </button>
        )}
      </div>

      <div className="relative min-h-0 flex-1">
        <PanoramaViewer
          panoramaPath={panorama.imageUrl}
          initialYaw={arrivalYaw}
          plugins={plugins}
          onReady={handleReady}
          swapTransitionMs={reduced ? 0 : FADE_MS}
          swapZoom={arrivalZoom}
          onSwapped={finishStep}
          onError={stepFailed}
          className="h-full w-full"
        />

        {/* The walk. The arrow you clicked stays lit while the camera turns to
            it; from the moment the next sphere is asked for until its photo is
            on screen there are none, because they would already be the next
            sphere's arrows laid over the last one's floor. */}
        {calibrated && settled && !placing && !draft && !calibration?.active && (
          <FloorArrows viewer={viewer} arrows={arrows} busyId={walkingTo} onWalk={(id) => void walk(id)} onPreload={preload} />
        )}

        {viewer && !settled && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center">
            <span className="gg-tape bg-[var(--gg-lime)] text-[#141118]">{walkingTo !== null ? 'Idę…' : 'Wczytywanie…'}</span>
          </div>
        )}

        {/* No direction yet: the list, with arrows drawn the way the plan points. */}
        {!calibrated && settled && neighbours.length > 0 && walkingTo === null && !draft && !selected && (
          <div className="absolute inset-x-2 bottom-2 z-10 flex flex-col gap-1.5">
            <span className="self-start border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.82)] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#C2B2D8]">
              Dokąd dalej · strzałki jak na planie
            </span>
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {neighbours.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => void walk(n.id)}
                  onPointerEnter={() => preload(n.id)}
                  className="flex flex-none cursor-pointer items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.86)] px-2.5 py-2 text-left shadow-[2px_2px_0_rgb(0_0_0_/_0.45)] hover:border-[var(--gg-lime)] sm:py-1.5"
                >
                  <img
                    src={ggIcon('ui', 'arrow-left')}
                    alt=""
                    aria-hidden
                    draggable={false}
                    width={14}
                    height={14}
                    className="w-[14px] flex-none select-none"
                    style={{
                      // The glyph points left, so +90° puts 0 rad (map-up) at "ahead".
                      transform: `rotate(${n.bearing + Math.PI / 2}rad)`,
                      filter: 'brightness(0) saturate(100%) invert(88%) sepia(9%) saturate(600%) hue-rotate(230deg)',
                    }}
                  />
                  <span className="flex flex-col">
                    <span className="max-w-[9rem] truncate font-ui text-[12px] font-bold text-white">
                      {n.place ?? n.name}
                    </span>
                    <span className="font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#9587AE]">
                      {Math.max(1, Math.round(n.distance / MAP_PIXELS_PER_METER))} m
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Admin: which way does this photo face? */}
        {calibration?.active && (
          <div className="absolute inset-x-2 bottom-2 z-20 flex flex-col gap-2 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3 shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
            <p className="m-0 font-ui text-[13px] font-bold leading-snug text-[var(--gg-ink)]">
              Obróć widok tak, żeby na środku było coś, co widać na planie (drzwi, schody, róg sali), i kliknij to samo miejsce na planie.
            </p>
            <GGMeta className="block">
              {calibrated
                ? 'Albo popraw obecny kierunek: strzałki na podłodze powinny celować w przejścia.'
                : 'Różowa kreska na środku to miejsce, które wskazujesz.'}
            </GGMeta>
            <div className="flex flex-wrap gap-1.5">
              {calibration.onPickOnPlan && (
                <button
                  type="button"
                  onClick={calibration.onPickOnPlan}
                  className={`${BTN} bg-[var(--gg-yellow)] text-[#141118] lg:hidden`}
                >
                  Wskaż na planie →
                </button>
              )}
            </div>
            {calibrated && (
              <div className="flex flex-wrap gap-1.5">
                {([['⟲ 10°', -10], ['⟲ 2°', -2], ['2° ⟳', 2], ['10° ⟳', 10]] as const).map(([label, deg]) => (
                  <button
                    key={label}
                    type="button"
                    disabled={calibration.saving}
                    onClick={() => calibration.onNudge((deg * Math.PI) / 180)}
                    className={`${BTN} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {calibration?.active && (
          <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
            {/* The aim: whatever is under this is what the click on the plan means. */}
            <span className="block h-10 w-[3px] bg-[var(--gg-pink)] shadow-[0_0_0_2px_#141118]" />
          </div>
        )}

        {placing && (
          <div className="pointer-events-none absolute inset-x-0 top-2 z-10 flex justify-center">
            <span className="gg-tape bg-[var(--gg-pink)] text-white">
              Kliknij miejsce, które chcesz opisać
            </span>
          </div>
        )}

        {onAddHotspot && !draft && !calibration?.active && (
          <button
            type="button"
            onClick={() => setPlacing((v) => !v)}
            className={`absolute right-2 top-2 z-10 ${BTN} text-[#141118] ${placing ? 'bg-[var(--gg-yellow)]' : 'bg-[var(--gg-lime)]'}`}
          >
            {placing ? 'Anuluj' : '+ Etykieta'}
          </button>
        )}

        {/* The plan in the corner, on a phone, where the real one is a tab away. */}
        {miniMap && !calibration?.active && (
          <button
            type="button"
            onClick={miniMap.onOpen}
            aria-label="Pokaż plan"
            className="absolute left-2 top-2 z-10 h-[92px] w-[92px] cursor-pointer overflow-hidden rounded-full border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] p-0 shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_rgb(0_0_0_/_0.45)] lg:hidden"
          >
            <span
              aria-hidden
              className="absolute inset-0"
              style={{
                // The plan at 0.22 px per plan pixel (about 16 m across the
                // circle), centred on where you stand.
                backgroundImage: `url(${miniMap.src})`,
                backgroundSize: '440px 440px',
                backgroundPosition: `${43 - panorama.x * 0.22}px ${43 - panorama.y * 0.22}px`,
                backgroundRepeat: 'no-repeat',
              }}
            />
            <ViewCone store={camera} panoramaId={panorama.id} northYaw={panorama.northYaw} left={43} top={43} reach={36} />
          </button>
        )}

        {/* A label the reader tapped. */}
        {selected && (
          <div className="absolute inset-x-2 bottom-2 z-20 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3 shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="m-0 font-display text-[15px] uppercase tracking-[1px] text-[var(--gg-ink)]">
                  {selected.name}
                </p>
                {selected.description && (
                  <p className="m-0 mt-1 font-ui text-[13px] leading-snug text-[var(--gg-muted)]">
                    {selected.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Zamknij"
                className="flex-none cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--gg-ink)]"
              >
                ✕
              </button>
            </div>
            {onDeleteHotspot && (
              <button
                type="button"
                onClick={async () => { await onDeleteHotspot(selected.id); setSelected(null) }}
                className={`${BTN} mt-2 bg-[var(--gg-pink)] text-white`}
              >
                Usuń etykietę
              </button>
            )}
          </div>
        )}

        {/* The admin's draft form. */}
        {draft && (
          <div className="absolute inset-x-2 bottom-2 z-20 flex flex-col gap-2 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3 shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
            <GGMeta>Nowa etykieta w tym kierunku</GGMeta>
            <input
              autoFocus
              className={FIELD}
              placeholder="Co tu jest? Np. „Klasa religijno-plastyczna”"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
            <textarea
              className={`${FIELD} min-h-[64px] resize-y`}
              placeholder="Opis: kto tu uczy, co się tu dzieje"
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
            <select
              className={FIELD}
              value={draft.roomType}
              onChange={(e) => setDraft({ ...draft, roomType: e.target.value as RoomType })}
            >
              {ROOM_TYPES.map((t) => (
                <option key={t} value={t}>{ROOM_TYPE_META[t].label}</option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={saving || !draft.name.trim()}
                onClick={saveDraft}
                className={`${BTN} bg-[var(--gg-lime)] text-[#141118]`}
              >
                {saving ? '…' : 'Zapisz'}
              </button>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className={`${BTN} bg-[var(--gg-paper)] text-[var(--gg-ink)]`}
              >
                Anuluj
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
