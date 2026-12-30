'use client'

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { MarkersPlugin, events } from '@photo-sphere-viewer/markers-plugin'
import type { PanoramaInstance } from '@/features/game/PanoramaViewer'
import { preferredPanoramaWidth } from '@/features/game/panoramaVariant'
import { bearingForYaw, type ExplorePanoramaDTO, type PanoramaHotspotDTO } from '@/lib/mapAreas'
import { useReducedMotion } from '@/lib/reducedMotion'
import type { CameraStore } from './cameraStore'
import { createWarmer, exploreImageUrl, isWarm, previewImageUrl, saveDataOn, trimPanoramaCache } from './panoramaImages'
import { normText, placeLook } from './places'
import type { Sphere, WalkFrom } from './useSchoolWalk'
import type { WalkArrow } from './walkGraph'

/**
 * The 360 on the screen and the camera in it.
 *
 * A step (an arrow, or the floor in its direction) turns the camera to the arrow and leans in, then the next photo fades in on the same
 * viewer, facing the way you were walking. With less motion both are instant. The viewer is never rebuilt between steps (`swapTransitionMs`
 * of PanoramaViewer), so nothing goes dark.
 *
 * Which file: the size this device gets in the game too (panoramaImages.ts). While you look around, the small copies of the 360s the arrows
 * lead to are fetched into the viewer's cache; a step to one of those fades in from it at once and the full file replaces it a moment later,
 * without moving the camera.
 */

/** How long the turn towards an arrow takes, the fade into the next photo, and the sharpening after a small copy. */
const TURN_MS = 380
const FADE_MS = 520
const SHARPEN_MS = 320
/** How far a step zooms in before the next photo fades in. */
const STEP_ZOOM = 14
/** A flight of stairs shorter than this on the plan has no useful bearing: keep facing the way you look. */
const MIN_HEADING_RUN_PX = 40

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const bearable = (e: unknown) => void e // the viewer was torn down, or a finger took over the turn

/** A label on a wall, as the HTML the markers plugin wants: a button, so Tab finds it. The name is free text, so it is escaped. */
function labelHtml(spot: PanoramaHotspotDTO): string {
  const name = spot.name.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
  return `<button type="button" class="wp10-label" data-label="${spot.id}" style="--rc:${placeLook({ type: spot.roomType }).tape}"><b>${name}</b><i></i></button>`
}

/** What the viewer tells about a click on the photo. */
interface PhotoClick {
  data?: { yaw?: number; pitch?: number; rightclick?: boolean; target?: HTMLElement }
}

export function useSphere({
  sphere,
  next,
  camera,
  byId,
  onWalk,
  onPhoto,
  onLabel,
}: {
  sphere: Sphere
  /** the 360 the route goes to next */
  next: number | null
  camera: CameraStore
  byId: ReadonlyMap<number, ExplorePanoramaDTO>
  onWalk: (id: number, from: WalkFrom) => void
  /** the photo itself was clicked, not a label on it */
  onPhoto: (yaw: number, pitch: number) => void
  onLabel: (label: PanoramaHotspotDTO) => void
}) {
  const { panorama, arrows, labels, lookAt } = sphere
  const reduced = useReducedMotion()
  const live = useRef<PanoramaInstance | null>(null)
  const [viewer, setViewer] = useState<PanoramaInstance | null>(null)
  /** the arrow being walked along, from the press until the next photo has faded in */
  const [walking, setWalking] = useState<string | null>(null)
  /** the arrow under the pointer or the focus: its files are fetched first */
  const [warm, setWarm] = useState<string | null>(null)
  /** the last step came from the keyboard: the next arrows take the focus */
  const [byKeys, setByKeys] = useState(false)
  // the viewer is built anew when this changes
  const plugins = useMemo(() => [MarkersPlugin], [])

  /* ---------------------------------------------------------------- the file */

  const [width] = useState(preferredPanoramaWidth)
  const [warmer] = useState(() => createWarmer({ saveData: saveDataOn() }))
  useEffect(() => () => warmer.dispose(), [warmer])

  const full = exploreImageUrl(panorama, width)
  /* The file a 360 starts from is decided once, when it is entered: a small copy that turns warm in the middle of a load never restarts it. */
  const [source, setSource] = useState({ id: panorama.id, url: full, full })
  if (source.id !== panorama.id || source.full !== full) {
    const small = previewImageUrl(panorama)
    setSource({ id: panorama.id, url: viewer && small !== full && isWarm(small) ? small : full, full })
  }
  const current = useRef(source)
  useEffect(() => {
    current.current = source
  }, [source])

  /* The 360 whose photo is on the screen. It trails `panorama` while the next file loads and fades in, and until it catches up nothing of the
     new one is drawn: its arrows and labels stand in its own directions, and the camera still looks at the old photo. */
  const [shown, setShown] = useState<number | null>(null)
  const settled = shown === panorama.id

  const sharpen = useCallback(() => {
    const { url, full: file } = current.current
    if (url === file) return
    live.current?.setPanorama(file, { showLoader: false, transition: reduced ? false : { speed: SHARPEN_MS, rotation: false, effect: 'fade' } }).catch(bearable)
  }, [reduced])

  const ready = useCallback((v: PanoramaInstance) => {
    live.current = v
    setViewer(v)
    setShown(current.current.id)
    sharpen()
  }, [sharpen])

  const swapped = useCallback((path: string) => {
    setWalking(null)
    if (path !== current.current.url) return
    setShown(current.current.id)
    sharpen()
  }, [sharpen])

  /* The next step of the route first, then the arrow you point at, then the small copy of every other one; the full files last. */
  useEffect(() => {
    if (!settled) return
    const to = (id: number | null | undefined) => (id == null ? undefined : byId.get(id))
    const ahead = to(next)
    const aimed = to(arrows.find((a) => a.key === warm)?.toId)
    const real = (p: ExplorePanoramaDTO | undefined): p is ExplorePanoramaDTO => p !== undefined
    const want = [...new Set([
      ...[ahead, aimed, ...arrows.map((a) => to(a.toId))].filter(real).map(previewImageUrl),
      ...[aimed, ahead].filter(real).map((p) => exploreImageUrl(p, width)),
    ])]
    warmer.want(want)
    trimPanoramaCache(new Set([...want, source.url, source.full]))
  }, [settled, arrows, next, warm, byId, width, warmer, source])

  /* ---------------------------------------------------------------- the camera */

  /* The plan's cone follows it, tagged with the photo that is on the screen. It stays where it was left when the 360 closes. */
  useEffect(() => {
    if (!viewer || shown === null) return
    const tell = () => {
      try {
        camera.set({ panoramaId: shown, ...viewer.getPosition() })
      } catch (e) {
        bearable(e)
      }
    }
    tell()
    viewer.addEventListener('position-updated', tell)
    return () => viewer.removeEventListener('position-updated', tell)
  }, [viewer, camera, shown])

  const turn = useCallback((to: { yaw: number; pitch: number }, speed: number) => {
    try {
      if (reduced) live.current?.rotate(to)
      else live.current?.animate({ ...to, speed })
    } catch (e) {
      bearable(e)
    }
  }, [reduced])

  /** Bring an arrow into view without taking it. */
  const face = useCallback((a: WalkArrow | null | undefined) => {
    if (a?.yaw != null) turn({ yaw: a.yaw, pitch: clamp(a.pitch + 0.3, -0.5, 0.1) }, 420)
  }, [turn])

  /** Take a step: turn to the arrow, lean in, hand over to the next photo. */
  const walk = useCallback(async (a: WalkArrow, keyboard = false) => {
    if (walking !== null) return
    setWalking(a.key)
    setByKeys(keyboard)
    const v = live.current
    let zoom: number | null = null
    let heading: number | null = a.distance >= MIN_HEADING_RUN_PX ? a.bearing : null
    try {
      if (v) {
        const at = v.getPosition()
        zoom = v.getZoomLevel()
        if (heading === null && panorama.northYaw !== null) heading = bearingForYaw(panorama.northYaw, at.yaw)
        if (a.yaw !== null && !reduced) await v.animate({ yaw: a.yaw, pitch: clamp(at.pitch, -0.35, 0.05), zoom: Math.min(100, zoom + STEP_ZOOM), speed: TURN_MS })
      }
    } catch (e) {
      bearable(e)
    }
    onWalk(a.toId, { heading, zoom })
  }, [walking, reduced, panorama.northYaw, onWalk])

  /* ---------------------------------------------------------------- the labels on the walls */

  useEffect(() => {
    const plugin = viewer?.getPlugin?.<MarkersPlugin>(MarkersPlugin)
    if (!plugin) return
    plugin.clearMarkers()
    if (!settled) return
    for (const spot of labels) {
      plugin.addMarker({ id: `label-${spot.id}`, position: { yaw: spot.yaw, pitch: spot.pitch }, html: labelHtml(spot), anchor: 'bottom center', style: { cursor: 'pointer' } })
    }
  }, [viewer, labels, settled])

  const clicked = useEffectEvent(({ data }: PhotoClick) => {
    if (typeof data?.yaw === 'number' && !data.rightclick && !data.target?.closest?.('.psv-marker')) onPhoto(data.yaw, data.pitch ?? 0)
  })
  const opened = useEffectEvent((id: string) => {
    const label = labels.find((l) => `label-${l.id}` === id)
    if (label) onLabel(label)
  })
  useEffect(() => {
    if (!viewer) return
    const click = (e: PhotoClick) => clicked(e)
    const open = (e: Event) => e instanceof events.SelectMarkerEvent && opened(e.marker.id)
    const plugin = viewer.getPlugin?.<MarkersPlugin>(MarkersPlugin)
    viewer.addEventListener('click', click)
    plugin?.addEventListener('select-marker', open)
    return () => {
      viewer.removeEventListener('click', click)
      plugin?.removeEventListener('select-marker', open)
    }
  }, [viewer])

  /* A room picked for a 360 that does not know its directions: turn to the label with its name once the labels are in, one time only. */
  const looked = useRef<string | null>(null)
  useEffect(() => {
    if (!lookAt || !settled || looked.current === `${panorama.id} ${lookAt}`) return
    const spot = labels.find((l) => normText(l.name) === normText(lookAt))
    if (!spot) return
    looked.current = `${panorama.id} ${lookAt}`
    turn({ yaw: spot.yaw, pitch: clamp(spot.pitch, -0.2, 0.2) }, 700)
  }, [labels, lookAt, panorama.id, settled, turn])

  return {
    viewer,
    settled,
    walking,
    byKeys,
    focusTaken: useCallback(() => setByKeys(false), []),
    walk,
    face,
    setWarm,
    /** for PanoramaViewer */
    pano: { panoramaPath: source.url, plugins, onReady: ready, swapTransitionMs: reduced ? 0 : FADE_MS, swapZoom: sphere.zoom, onSwapped: swapped, onError: useCallback(() => setWalking(null), []) },
  }
}
