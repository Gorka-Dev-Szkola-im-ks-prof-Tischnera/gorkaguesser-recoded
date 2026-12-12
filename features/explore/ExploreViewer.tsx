'use client'

import './explore.css'

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react'
import { MarkersPlugin, type MarkerConfig } from '@photo-sphere-viewer/markers-plugin'
import '@photo-sphere-viewer/markers-plugin/index.css'
import PanoramaViewer, { type PanoramaInstance } from '@/features/game/PanoramaViewer'
import FloorArrows, { type FloorArrow } from '@/features/explore/FloorArrows'
import type { CameraStore } from '@/features/explore/cameraStore'
import { metres, normText, type WalkArrow } from '@/features/explore/walkGraph'
import {
  createWarmer,
  exploreImageUrl,
  isWarm,
  previewImageUrl,
  saveDataOn,
  trimPanoramaCache,
} from '@/features/explore/panoramaImages'
import { preferredPanoramaWidth } from '@/features/game/panoramaVariant'
import { GGMeta } from '@/components/gg'
import { ggIcon } from '@/lib/ggAssets'
import { useReducedMotion } from '@/lib/reducedMotion'
import { useAccessibility } from '@/components/AccessibilityProvider'
import {
  ROOM_TYPES,
  ROOM_TYPE_META,
  angleDelta,
  bearingForYaw,
  type ExplorePanoramaDTO,
  type PanoramaHotspotDTO,
  type RoomType,
} from '@/lib/mapAreas'
import { floorLabel, type Building, type Floor } from '@/lib/constants'

/* eslint-disable @next/next/no-img-element -- flat design art from /public at a
   fixed size; the optimiser adds a request per glyph for no benefit. */

/**
 * Standing inside a 360, the way Street View does it.
 *
 *   header    the room you are in, as the plan names it
 *   arrows    chevrons on the floor, one per place you can walk to, each
 *             with its name under it (FloorArrows)
 *   labels    what an admin wrote on the walls, anchored to a direction
 *   slots     the route banner and the phone's mini map, from the page
 *
 * ── Walking ────────────────────────────────────────────────────────────────
 * A step (an arrow, the floor in its direction, or a checkpoint on the plan
 * one arrow away) turns the camera to the arrow and leans in, then the next
 * sphere fades in on the same viewer facing the way you were walking. A jump
 * (a checkpoint further away, a search hit) only fades. Under reduced motion
 * both are instant. The viewer is never rebuilt between steps (see
 * `swapTransitionMs` on PanoramaViewer), so there is no loading wall.
 *
 * ── Which file ─────────────────────────────────────────────────────────────
 * The size `pickPanoramaWidth` picks for this device, through
 * `/api/lern-map/panorama/<id>/image?w=` (panoramaImages.ts). While you look
 * around, the 640 px copies of the 360s the arrows lead to are fetched into
 * the viewer's cache; a step to one of those fades in from it at once and the
 * full file replaces it a moment later, without moving the camera.
 *
 * ── Why it wraps PanoramaViewer instead of replacing it ────────────────────
 * `features/game/PanoramaViewer.tsx` already owns the parts that are easy to get
 * wrong: the dynamic import that keeps three.js out of the server bundle, the
 * double `autoSize()` that stops the sphere being letterboxed inside a flex
 * parent, the ResizeObserver, the retry card. The markers plugin is passed in
 * as a prop, so the game, which does not use labels, never loads it.
 */

/** How a sphere was entered, for the walk's arrival. */
export interface WalkFrom {
  /** Plan bearing of the walk, for facing the same way on arrival. */
  heading: number | null
  /** Zoom to settle back to after the step's lean. */
  zoom: number | null
}

export interface ExploreViewerHandle {
  /** Walk along this sphere's arrow to `toId`, the way clicking it would. False when there is none. */
  walkTo: (toId: number) => boolean
  /** Turn to the arrow that leads to `toId`, without taking it. False when there is none to turn to. */
  faceTo: (toId: number) => boolean
  /** The plan bearing the camera faces, when the sphere is calibrated. */
  heading: () => number | null
  /** The camera's yaw in this sphere. */
  yaw: () => number | null
}

export interface ExploreViewerProps {
  panorama: ExplorePanoramaDTO
  /** Sphere yaw to face when this panorama is opened or walked into. */
  arrivalYaw: number
  /** Zoom level to settle at after a step, so a walk does not keep zooming in. */
  arrivalZoom?: number
  hotspots: PanoramaHotspotDTO[]
  /** Where you can walk from here (walkGraph.ts). */
  arrows: readonly WalkArrow[]
  /** Every visible 360, for the files the arrows lead to. */
  panoramaById: ReadonlyMap<number, ExplorePanoramaDTO>
  /** The next 360 of the route you follow; its arrow is lit. */
  routeNextId?: number | null
  /** The room the panorama stands in, if the plan says. */
  placeName: string | null
  /** Rooms right next to it, for a 360 taken in a corridor. */
  nearby?: string[]
  onWalk: (panoramaId: number, from: WalkFrom) => void
  onClose?: () => void
  /** The plan's view cone listens here. */
  camera: CameraStore
  /**
   * Turn to the label with this name once the labels arrive. How a room picked
   * on the plan is shown in a sphere that has no `northYaw` to aim with.
   */
  lookAtLabel?: string | null
  /** Admin only: placing a label. Absent for everyone else. */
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
  /** Over the top of the sphere: the route banner, or the way to start one. */
  topBar?: ReactNode
  /** Under it, top left: the phone's mini map. */
  corner?: ReactNode
  ref?: Ref<ExploreViewerHandle>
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
  'inline-flex min-h-11 cursor-pointer items-center justify-center border-2 border-[var(--gg-edge)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] disabled:cursor-not-allowed disabled:opacity-50'

/** Clicking the floor within this of an arrow walks along it. */
const FLOOR_CLICK_REACH = (34 * Math.PI) / 180
/** Below this pitch a click is on the floor rather than on a wall. */
const FLOOR_PITCH = -0.14
/** How long the turn towards an arrow takes, the fade into the next sphere, and the sharpen after a preview. */
const TURN_MS = 380
const FADE_MS = 520
const SHARPEN_MS = 320
/** How far a step zooms in before the next sphere fades in. */
const STEP_ZOOM = 14
/** A stairs step shorter than this on the plan has no useful bearing: keep facing the way you look. */
const MIN_HEADING_RUN_PX = 40

/** The marker bubble, as an HTML string: this is what the plugin renders. */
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
    `font-family:var(--font-mono,monospace);font-size:11px;font-weight:700;` +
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
  arrows,
  panoramaById,
  routeNextId = null,
  placeName,
  nearby = [],
  onWalk,
  onClose,
  camera,
  lookAtLabel = null,
  onAddHotspot,
  onDeleteHotspot,
  calibration,
  topBar,
  corner,
  ref,
  className = '',
}: ExploreViewerProps) {
  const viewerRef = useRef<PanoramaInstance | null>(null)
  const [viewer, setViewer] = useState<PanoramaInstance | null>(null)
  const [placing, setPlacing] = useState(false)
  const [draft, setDraft] = useState<HotspotDraft | null>(null)
  const [saving, setSaving] = useState(false)
  const [selected, setSelected] = useState<PanoramaHotspotDTO | null>(null)
  /** The arrow being walked through, from the click until the next sphere has faded in. */
  const [walkingKey, setWalkingKey] = useState<string | null>(null)
  /** The arrow under the pointer or the focus: its files are warmed first. */
  const [warmKey, setWarmKey] = useState<string | null>(null)
  /** The last step was taken from the keyboard: the next sphere's arrows take the focus. */
  const [keyboardStep, setKeyboardStep] = useState(false)
  const focusTaken = useCallback(() => setKeyboardStep(false), [])

  // The turn, the lean and the fade are driven from JS, so CSS cannot still
  // them: ask both the OS and the in-app "mniej ruchu" switch directly.
  const osReduced = useReducedMotion()
  const { settings: a11y } = useAccessibility()
  const reduced = osReduced || a11y.reduceMotion

  /* ── The file on screen ─────────────────────────────────────────────────── */

  /** This device's size, read once: the viewer only ever mounts in a browser. */
  const [width] = useState(preferredPanoramaWidth)
  const [warmer] = useState(() => createWarmer({ saveData: saveDataOn() }))
  useEffect(() => () => warmer.dispose(), [warmer])

  const fullUrl = exploreImageUrl(panorama, width)
  /**
   * The file this 360 starts from, decided once when it is entered: its warm
   * preview when a step can use one, else the full file. Fixed per panorama,
   * so a preview that turns warm mid-load never restarts the load.
   */
  const [source, setSource] = useState(() => ({ id: panorama.id, url: fullUrl, full: fullUrl }))
  if (source.id !== panorama.id || source.full !== fullUrl) {
    const preview = previewImageUrl(panorama)
    const url = viewer && preview !== fullUrl && isWarm(preview) ? preview : fullUrl
    setSource({ id: panorama.id, url, full: fullUrl })
  }

  /**
   * The panorama whose photo is actually on screen. It trails `panorama` for as
   * long as the next file takes to load and fade in, whether that is a step or
   * a jump from the plan, and until it catches up nothing that belongs to the
   * new sphere is drawn: its arrows and labels are placed in its yaw, and the
   * camera is still looking at the old one.
   */
  const [shownId, setShownId] = useState<number | null>(null)
  const settled = shownId === panorama.id
  const currentRef = useRef(source)
  useEffect(() => { currentRef.current = source }, [source])

  /** Swap the preview a step faded in from for the full file, where the camera already is. */
  const sharpen = useCallback(() => {
    const v = viewerRef.current
    const { url, full } = currentRef.current
    if (!v || url === full) return
    v.setPanorama(full, {
      showLoader: false,
      transition: reduced ? false : { speed: SHARPEN_MS, rotation: false, effect: 'fade' },
    }).catch(() => { /* the preview stays; PSV shows its own message */ })
  }, [reduced])

  const calibrated = panorama.northYaw !== null

  // Referentially stable, or PanoramaViewer's init effect would tear the sphere
  // down on every render: see the `plugins` prop's note.
  const plugins = useMemo(() => [MarkersPlugin], [])

  const markers = useCallback((v: PanoramaInstance) => v.getPlugin?.<MarkersPlugin>(MarkersPlugin) ?? null, [])

  /** The arrows that lie on the floor: those with a spot in this sphere. */
  const floorArrows = useMemo<FloorArrow[]>(
    () => arrows.flatMap((a) => (a.yaw === null ? [] : [{
      key: a.key,
      label: a.label,
      kind: a.kind,
      yaw: a.yaw,
      pitch: a.pitch,
      auto: a.auto,
      meters: metres(a.distance),
      next: a.toId === routeNextId,
    }])),
    [arrows, routeNextId],
  )
  /** Arrows with no spot (an uncalibrated 360 with nothing placed by hand): listed instead. */
  const listArrows = useMemo(() => arrows.filter((a) => a.yaw === null), [arrows])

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
    sharpen()
  }, [sharpen])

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

  /* Keep the next files warm, and the cache cut back to them. The next step
     of a route first, then the arrow you point at, then every other arrow's
     preview; the full files last, as they are the big ones. */
  useEffect(() => {
    if (!settled) return
    const target = (key: string | null) => {
      const a = key ? arrows.find((x) => x.key === key) : undefined
      return a ? panoramaById.get(a.toId) ?? null : null
    }
    const next = routeNextId !== null ? panoramaById.get(routeNextId) ?? null : null
    const hovered = target(warmKey)
    const previews = [next, hovered, ...arrows.map((a) => panoramaById.get(a.toId) ?? null)]
      .filter((p): p is ExplorePanoramaDTO => p !== null)
      .map(previewImageUrl)
    const fulls = [hovered, next]
      .filter((p): p is ExplorePanoramaDTO => p !== null)
      .map((p) => exploreImageUrl(p, width))
    const want = [...new Set([...previews, ...fulls])]
    warmer.want(want)
    trimPanoramaCache(new Set([...want, source.url, source.full]))
  }, [settled, arrows, routeNextId, warmKey, panoramaById, width, warmer, source])

  /* A room picked on the plan, in a sphere that cannot aim by `northYaw`: turn
     to the label that carries its name, once the labels are in. Once per
     panorama, so looking around afterwards is not undone by a re-render. */
  const lookedAt = useRef<string | null>(null)
  useEffect(() => {
    const v = viewerRef.current
    if (!v || !lookAtLabel || !settled) return
    const key = `${panorama.id}:${lookAtLabel}`
    if (lookedAt.current === key) return
    const want = normText(lookAtLabel)
    const spot = hotspots.find((h) => normText(h.name) === want)
    if (!spot) return
    lookedAt.current = key
    try {
      const target = { yaw: spot.yaw, pitch: Math.max(-0.2, Math.min(0.2, spot.pitch)) }
      if (reduced) v.rotate(target)
      else v.animate({ ...target, speed: 700 })
    } catch { /* torn down */ }
  }, [hotspots, lookAtLabel, panorama.id, settled, viewer, reduced])

  /** The plan bearing the camera faces right now, if this sphere is calibrated. */
  const cameraHeading = useCallback((): number | null => {
    const v = viewerRef.current
    if (!v || panorama.northYaw === null) return null
    try {
      return bearingForYaw(panorama.northYaw, v.getPosition().yaw)
    } catch {
      return null
    }
  }, [panorama.northYaw])

  /**
   * One step: turn to the arrow, lean in, hand over to the next sphere.
   * `keyboard`: taken with Enter or Space, so the next sphere's arrows take
   * the focus (disabling these drops it to the page).
   */
  const walk = useCallback(async (key: string, keyboard = false) => {
    const v = viewerRef.current
    const a = arrows.find((x) => x.key === key)
    if (!a || walkingKey !== null) return
    setSelected(null)
    setPlacing(false)
    setWalkingKey(key)
    setKeyboardStep(keyboard)
    let zoom: number | null = null
    try { zoom = v?.getZoomLevel() ?? null } catch { /* not ready */ }
    // Stairs right under you have no direction worth keeping on the plan:
    // keep facing the way you were looking instead.
    const heading = a.distance >= MIN_HEADING_RUN_PX ? a.bearing : cameraHeading()
    if (v && a.yaw !== null && !reduced) {
      try {
        const pitch = Math.max(-0.35, Math.min(0.05, v.getPosition().pitch))
        await v.animate({ yaw: a.yaw, pitch, zoom: Math.min(100, (zoom ?? 50) + STEP_ZOOM), speed: TURN_MS })
      } catch { /* a grab mid-turn cancels it; walk anyway */ }
    }
    onWalk(a.toId, { heading, zoom })
  }, [arrows, walkingKey, reduced, onWalk, cameraHeading])

  /** Turn to an arrow that is off screen, so it can be seen before it is taken. */
  const face = useCallback((key: string) => {
    const v = viewerRef.current
    const a = arrows.find((x) => x.key === key)
    if (!v || !a || a.yaw === null) return
    const target = { yaw: a.yaw, pitch: Math.max(-0.5, Math.min(0.1, a.pitch + 0.3)) }
    try {
      if (reduced) v.rotate(target)
      else v.animate({ ...target, speed: 420 })
    } catch { /* torn down */ }
  }, [arrows, reduced])

  useImperativeHandle(ref, () => ({
    walkTo: (toId: number) => {
      const a = arrows.find((x) => x.toId === toId)
      if (!a || !settled) return false
      void walk(a.key)
      return true
    },
    faceTo: (toId: number) => {
      const a = arrows.find((x) => x.toId === toId)
      if (!a || a.yaw === null || !settled) return false
      face(a.key)
      return true
    },
    heading: cameraHeading,
    yaw: () => {
      try { return viewerRef.current?.getPosition().yaw ?? null } catch { return null }
    },
  }), [arrows, settled, walk, face, cameraHeading])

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
      if ((data.pitch ?? 0) > FLOOR_PITCH || floorArrows.length === 0) return
      let best: FloorArrow | null = null
      let bestDelta = FLOOR_CLICK_REACH
      for (const a of floorArrows) {
        const d = Math.abs(angleDelta(data.yaw, a.yaw))
        if (d < bestDelta) {
          best = a
          bestDelta = d
        }
      }
      if (best) void walk(best.key)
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
  }, [viewer, placing, onAddHotspot, hotspots, floorArrows, walk, calibration?.active])

  /** The next photo is in: it is now the one on screen. A preview then sharpens. */
  const finishStep = useCallback((path: string) => {
    setWalkingKey(null)
    if (path !== currentRef.current.url) return
    setShownId(currentRef.current.id)
    sharpen()
  }, [sharpen])
  const stepFailed = useCallback(() => setWalkingKey(null), [])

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
  const walkingTo = walkingKey ? arrows.find((a) => a.key === walkingKey) ?? null : null
  const showWalk = settled && !placing && !draft && !calibration?.active

  return (
    <div className={`relative flex flex-col overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[#1B1524] ${className}`}>
      {/* Header: where you are standing. Above the sphere rather than floating
          on it, so a long description never covers the view. */}
      <div className="flex flex-none items-start gap-2 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="m-0 truncate font-display text-[16px] uppercase tracking-[1px] text-white">
            {title}
          </p>
          <p className="m-0 mt-0.5 truncate font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#9587AE]">
            {placeName ? `${panorama.name} · ` : ''}{panorama.building} · {floorName}
            {!placeName && nearby.length > 0 ? ` · obok: ${nearby.join(', ')}` : ''}
          </p>
          {panorama.description && (
            <p className="m-0 mt-1 line-clamp-2 font-ui text-[12px] leading-snug text-[#B7A8C9]">
              {panorama.description}
            </p>
          )}
        </div>
        {onAddHotspot && !draft && !calibration?.active && (
          <button
            type="button"
            onClick={() => setPlacing((v) => !v)}
            className={`${BTN} flex-none px-2 text-[#141118] ${placing ? 'bg-[var(--gg-yellow)]' : 'bg-[var(--gg-lime)]'}`}
          >
            {placing ? 'Anuluj' : '+ Etykieta'}
          </button>
        )}
        {calibration && (
          <button
            type="button"
            onClick={calibration.onToggle}
            aria-pressed={calibration.active}
            title="Ustaw, w którą stronę planu patrzy to zdjęcie"
            className={`${BTN} flex-none px-2 ${calibration.active ? 'bg-[var(--gg-yellow)] text-[#141118]' : calibrated ? 'bg-[var(--gg-card)] text-[var(--gg-ink)]' : 'bg-[var(--gg-pink)] text-white'}`}
          >
            {calibration.active ? 'Gotowe' : calibrated ? 'Kierunek' : 'Ustaw kierunek'}
          </button>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij widok 360"
            className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center border-2 border-[var(--gg-sketch)] bg-transparent font-mono text-[14px] font-bold text-[#C2B2D8] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            ✕
          </button>
        )}
      </div>

      <div className="relative min-h-0 flex-1">
        <PanoramaViewer
          panoramaPath={source.url}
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
        {showWalk && (
          <FloorArrows
            viewer={viewer}
            arrows={floorArrows}
            busyKey={walkingKey}
            onWalk={(key, keyboard) => void walk(key, keyboard)}
            onWarm={setWarmKey}
            onFace={face}
            takeFocus={keyboardStep}
            onFocusTaken={focusTaken}
          />
        )}

        {/* The page's slots: the route banner, then the phone's mini map. */}
        {(topBar || corner) && !calibration?.active && !draft && (
          <div className="pointer-events-none absolute inset-x-2 top-2 z-20 flex flex-col items-start gap-2">
            {topBar}
            {corner}
          </div>
        )}

        {viewer && !settled && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center">
            <span className="gg-tape bg-[var(--gg-lime)] text-[#141118]">
              {walkingTo ? `Idę: ${walkingTo.label}…` : 'Wczytywanie…'}
            </span>
          </div>
        )}

        {/* No direction for these: the list, each with an arrow drawn the way
            the plan points. */}
        {showWalk && listArrows.length > 0 && walkingKey === null && !selected && (
          <ArrowList
            arrows={listArrows}
            routeNextId={routeNextId}
            onWalk={(key, keyboard) => void walk(key, keyboard)}
            onWarm={setWarmKey}
            // Arrows on the floor, where there are any, are the ones to land on.
            takeFocus={keyboardStep && floorArrows.length === 0}
            onFocusTaken={focusTaken}
          />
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
          <div className="pointer-events-none absolute inset-x-0 top-2 z-30 flex justify-center">
            <span className="gg-tape bg-[var(--gg-pink)] text-white">
              Kliknij miejsce, które chcesz opisać
            </span>
          </div>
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
                className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] font-mono text-[13px] font-bold text-[var(--gg-ink)]"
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

/**
 * The ways on from a sphere that cannot place them on its floor (no
 * `northYaw` and nothing placed by hand): a row of buttons, each with an
 * arrow drawn the way the plan points.
 */
function ArrowList({
  arrows,
  routeNextId,
  onWalk,
  onWarm,
  takeFocus,
  onFocusTaken,
}: {
  arrows: readonly WalkArrow[]
  routeNextId: number | null
  onWalk: (key: string, keyboard: boolean) => void
  onWarm: (key: string | null) => void
  /** The step here was taken from the keyboard: focus the next one to take. */
  takeFocus: boolean
  onFocusTaken: () => void
}) {
  const rowRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!takeFocus) return
    const row = rowRef.current
    const el = row?.querySelector<HTMLButtonElement>('[data-next]') ?? row?.querySelector<HTMLButtonElement>('button')
    el?.focus({ preventScroll: true })
    onFocusTaken()
  }, [takeFocus, onFocusTaken])

  return (
    <div className="absolute inset-x-2 bottom-2 z-10 flex flex-col gap-1.5">
      <span className="self-start border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.82)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#C2B2D8]">
        Dokąd dalej · strzałki jak na planie
      </span>
      <div ref={rowRef} className="flex gap-1.5 overflow-x-auto pb-0.5">
        {arrows.map((a) => {
          const next = a.toId === routeNextId
          return (
            <button
              key={a.key}
              type="button"
              data-next={next || undefined}
              onClick={(e) => onWalk(a.key, e.detail === 0)}
              onPointerEnter={() => onWarm(a.key)}
              onFocus={() => onWarm(a.key)}
              aria-label={`${next ? 'Następny krok trasy. ' : ''}Idź: ${a.label}, ${metres(a.distance)} m${a.auto ? ', strzałka automatyczna' : ''}`}
              className={`flex min-h-11 flex-none cursor-pointer items-center gap-1.5 border-2 px-2.5 py-1.5 text-left shadow-[2px_2px_0_rgb(0_0_0_/_0.45)] outline-none hover:border-[var(--gg-lime)] focus-visible:border-[var(--gg-lime)] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--gg-lime)] ${
                next ? 'border-[var(--gg-pink)] bg-[rgb(70_10_44_/_0.92)]' : 'border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.86)]'
              } ${a.auto ? 'border-dashed' : ''}`}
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
                  transform: `rotate(${a.bearing + Math.PI / 2}rad)`,
                  filter: 'brightness(0) saturate(100%) invert(88%) sepia(9%) saturate(600%) hue-rotate(230deg)',
                }}
              />
              <span className="flex flex-col">
                <span className="max-w-[9rem] truncate font-ui text-[12px] font-bold text-white">
                  {a.label}
                </span>
                <span className="font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#9587AE]">
                  {metres(a.distance)} m{a.auto ? ' · auto' : ''}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
