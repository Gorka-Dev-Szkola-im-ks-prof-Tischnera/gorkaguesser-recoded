'use client'

import { useEffect, useRef, useMemo, useState, useCallback, useId, useImperativeHandle, type Ref } from 'react'
import { Btn } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import type { ModifierKey } from '@/lib/gameSettings'
import { prefersReducedMotion } from '@/lib/reducedMotion'

/**
 * How much of the room is in view, in degrees: the closest, the widest and where a round starts. `Zoom` (the modifier) keeps the player
 * close: the widest it lets them see is less than the usual start.
 */
const FOV = { near: 30, far: 90, still: 70, close: 26, closeFar: 42 } as const

/** A double tap comes twice as close; from closer than this it goes back to the start. */
const DOUBLE_TAP = { times: 2, back: 1.6, ms: 260 } as const

const tanHalf = (fov: number) => Math.tan((fov * Math.PI) / 360)

/**
 * How many blocks wide the `pixelated` view is, on every device.
 *
 * The old filter used a fixed 16 CSS-px block, so a 1920px desktop saw ~120 blocks
 * and a 390px phone saw ~24: the same modifier and the same reward, five times
 * harder on a phone. Fixing the block *count* instead of the block *size* makes the
 * modifier mean one thing everywhere and takes devicePixelRatio out of difficulty.
 */
const PIXELATE_TARGET_COLUMNS = 96

/** Floor for wide, short boxes, where the column target alone would leave a few rows. */
const PIXELATE_MIN_ROWS = 44

/**
 * The slice of three.js's `WebGLRenderer` the pixelation effect drives.
 *
 * Structural for the same reason `PanoramaInstance` is: three reaches us only as
 * photo-sphere-viewer's own dependency, not one this app declares, so importing it
 * here would tie the game to whatever version PSV happens to hoist.
 */
interface WebGLRendererLike {
  getPixelRatio: () => number
  /**
   * Resizes the drawing buffer and the viewport, without touching the canvas's CSS
   * size. That asymmetry is the whole trick: the sphere renders small and the browser
   * scales it back up, while every pointer coordinate stays in the same CSS box.
   */
  setPixelRatio: (ratio: number) => void
  domElement: HTMLCanvasElement
}

/** Runtime check, so an upstream rename degrades to the filter instead of throwing. */
function isWebGLRendererLike(value: unknown): value is WebGLRendererLike {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.getPixelRatio === 'function' &&
    typeof candidate.setPixelRatio === 'function' &&
    candidate.domElement instanceof HTMLCanvasElement
  )
}

/**
 * The pixel ratio that turns a `width` x `height` CSS box into a
 * `PIXELATE_TARGET_COLUMNS`-wide grid, or null when the box has no size yet.
 *
 * Null matters: `setPixelRatio(0)` gives a zero-width buffer and a dead context, and
 * a round's box is genuinely 0x0 for a beat while the flex layout settles.
 */
function pixelateRatio(width: number, height: number): number | null {
  if (!(width > 0) || !(height > 0)) return null
  const ratio = Math.max(PIXELATE_TARGET_COLUMNS / width, PIXELATE_MIN_ROWS / height)
  if (!Number.isFinite(ratio) || ratio <= 0) return null
  // Never above 1: a box narrower than the target cannot show the target's blocks,
  // and sharpening the sphere is not this modifier's job.
  return Math.min(ratio, 1)
}

/** The slice of the photo-sphere-viewer instance this component drives. */
export interface PanoramaInstance {
  destroy: () => void
  zoom: (v: number) => void
  getZoomLevel: () => number
  autoSize: () => void
  rotate: (position: { yaw: number; pitch: number }) => void
  animate: (options: { yaw?: number; pitch?: number; zoom?: number; speed: number | string }) => unknown
  addEventListener: (
    type: string,
    handler: (event: never) => void,
    options?: { once?: boolean },
  ) => void
  removeEventListener: (type: string, handler: (event: never) => void) => void
  getPosition: () => { yaw: number; pitch: number }
  /**
   * Plugin lookup, present only when the caller passed `plugins`.
   *
   * Typed loosely on purpose: the concrete plugin types live in packages this
   * component must not import, or the game would pull the markers plugin into
   * its bundle for a feature it does not use. Eksploruj narrows it at the call
   * site, where it already imports the real type.
   */
  getPlugin?: <T>(ctor: unknown) => T | null
  /**
   * PSV's renderer service. Its `renderer` field is the live `THREE.WebGLRenderer`:
   * marked `private` in the published types, but a plain runtime property, and the
   * only route to the drawing buffer that doesn't hijack `setCustomRenderer`, which
   * Eksploruj's markers plugin needs for hit-testing.
   */
  renderer?: { renderer?: unknown }
  /**
   * Marks the next frame dirty. Required after any pixel-ratio change: resizing the
   * drawing buffer clears it, and PSV's render loop only paints when this flag is set,
   * so without it the sphere goes blank until the player happens to drag.
   */
  needsUpdate?: () => void
  /**
   * Loads another panorama into the live viewer. Resolves `false` when a newer call
   * aborted it, and rejects when the file could not be loaded.
   */
  setPanorama: (
    path: string,
    options?: {
      position?: { yaw: number; pitch: number }
      zoom?: number
      showLoader?: boolean
      transition?: boolean | { speed?: number; rotation?: boolean; effect?: 'fade' | 'black' | 'white' }
    },
  ) => Promise<boolean>
  /** PSV's loader. Eksploruj warms the next sphere's file while you look at its arrow. */
  textureLoader?: { preloadPanorama?: (path: string) => Promise<unknown> }
  /** The first photo on its way. It is asked for in the constructor, so this is the only hold on it. */
  state?: { loadingPromise?: Promise<unknown> | null }
  /** Takes away PSV's own message, which is in English and has no button. */
  hideError: () => void
}

/**
 * The constructor options we pass. photo-sphere-viewer's own `ViewerConfig` is
 * stricter than the runtime accepts (it rejects `loadingImg: undefined`), so
 * this narrow shape is what the component actually relies on, which keeps the
 * call site type-checked without an `any` cast.
 */
interface PanoramaConfig {
  container: HTMLElement
  panorama: string
  defaultYaw: number
  defaultPitch: number
  minFov: number
  maxFov: number
  /** 0 is `maxFov`, 100 is `minFov` */
  defaultZoomLvl: number
  navbar: boolean
  loadingImg: undefined
  touchmoveTwoFingers: boolean
  mousemove: boolean
  mousewheel: boolean
  /**
   * photo-sphere-viewer only understands `'always'` and `'fullscreen'` here.
   * `true` is not parsed into either, so it silently left the keys off.
   */
  keyboard: false | 'always' | 'fullscreen'
  /** e.key patterns to PSV action names (ROTATE_UP, ZOOM_IN, ...). */
  keyboardActions?: Record<string, string>
  /**
   * Plugin constructors, or [constructor, config] pairs, exactly as
   * photo-sphere-viewer takes them. `unknown[]` rather than the real type for
   * the reason given on `getPlugin` above.
   */
  plugins?: unknown[]
}

type PanoramaCtor = new (config: PanoramaConfig) => PanoramaInstance

/** photo-sphere-viewer's cancellable `key-press` event, as much as we read. */
interface PsvKeypressEvent {
  key: string
  originalEvent?: KeyboardEvent
  preventDefault: () => void
}

/** Its `dblclick` event: where on the sphere, for a finger as well as for a mouse. */
interface PsvDoubleClickEvent {
  data: { yaw: number; pitch: number }
}

/** Stable placeholder, so parking the re-apply callback never re-renders anything. */
const noop = () => {}

/** Imperative handle: `ref.current.resetView()` flies back to the round's start. */
export interface PanoramaViewerHandle {
  /** Turns the camera back to where the round started. */
  resetView: () => void
  /** Only the zoom goes back; the camera keeps looking where it looks. */
  resetZoom: () => void
  /** The live instance, once there is one. */
  getViewer: () => PanoramaInstance | null
}

interface Props {
  panoramaPath: string
  className?: string
  modifiers?: ModifierKey[]
  gamemode?: 'standard' | 'no_move' | 'no_zoom' | 'no_move_no_zoom'
  initialYaw?: number
  onError?: () => void
  /** Fires once the sphere is painted and sized, with the live viewer instance. */
  onReady?: (viewer: PanoramaInstance) => void
  /**
   * Extra photo-sphere-viewer plugins. Eksploruj passes the markers plugin to
   * anchor its labels; the game passes nothing and so never loads it.
   *
   * Must be referentially stable: it is a dependency of the init effect, and a
   * fresh array every render would tear the viewer down on every render.
   */
  plugins?: unknown[]
  /**
   * Eksploruj's walk. When set, a new `panoramaPath` is faded in on the live viewer,
   * facing `initialYaw`, instead of the viewer being torn down and built again.
   * Rebuilding throws away the WebGL context, the markers plugin and the camera, and
   * flashes the loading wall between every two steps of a walk, which is the opposite
   * of walking. Milliseconds of cross-fade; 0 swaps without one.
   *
   * Left unset by the game, which wants a fresh viewer for every round.
   */
  swapTransitionMs?: number
  /** The zoom level a swap settles at. Unset keeps whatever the viewer is at. */
  swapZoom?: number
  /** A swap has finished fading in. */
  onSwapped?: (path: string) => void
  /** React 19 ref-as-prop, gives the parent `resetView()`. */
  ref?: Ref<PanoramaViewerHandle>
  /** How many times closer than at the start the photo is now: 1.5 for "×1,5". Below 1 when it is further. */
  onZoomed?: (times: number) => void
  /** false for a screen that has something of its own over the photo until `onReady`. */
  loader?: boolean
  /**
   * Whether the arrow, WASD and +/- keys turn and zoom the sphere. A game
   * screen turns this off while the map, the key help or the countdown is up,
   * so the same keys can drive those instead. Default true.
   */
  keysEnabled?: boolean
}

/**
 * PSV's defaults (arrows, PageUp/PageDown, + and -) plus WASD for turning,
 * the way lib/gameHotkeys.ts lists them. Patterns match `e.key`, with Shift
 * spelled out, so caps lock and a held Shift both still turn.
 */
const KEYBOARD_ACTIONS: Record<string, string> = {
  ArrowUp: 'ROTATE_UP',
  ArrowDown: 'ROTATE_DOWN',
  ArrowRight: 'ROTATE_RIGHT',
  ArrowLeft: 'ROTATE_LEFT',
  PageUp: 'ZOOM_IN',
  PageDown: 'ZOOM_OUT',
  Plus: 'ZOOM_IN',
  Minus: 'ZOOM_OUT',
  ...Object.fromEntries(
    (
      [
        ['w', 'ROTATE_UP'],
        ['s', 'ROTATE_DOWN'],
        ['d', 'ROTATE_RIGHT'],
        ['a', 'ROTATE_LEFT'],
      ] as const
    ).flatMap(([k, action]) => [
      [k, action],
      [k.toUpperCase(), action],
      [`Shift+${k}`, action],
      [`Shift+${k.toUpperCase()}`, action],
    ]),
  ),
}

export default function PanoramaViewer({
  panoramaPath,
  className = '',
  modifiers = [],
  gamemode = 'standard',
  initialYaw,
  onError,
  onReady,
  plugins,
  swapTransitionMs,
  swapZoom,
  onSwapped,
  ref,
  onZoomed,
  loader = true,
  keysEnabled = true,
}: Props) {
  const { scale } = useLayout()
  const containerRef = useRef<HTMLDivElement>(null)
  const mountRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<PanoramaInstance | null>(null)
  /** Where the camera started this round: what "reset view" returns to. */
  const startPosRef = useRef<{ yaw: number; pitch: number; zoom: number | null } | null>(null)
  /** The randomised yaw, remembered per panorama so a re-init keeps the same start. */
  const randomYawRef = useRef<{ path: string; yaw: number } | null>(null)
  const onReadyRef = useRef(onReady)
  useEffect(() => { onReadyRef.current = onReady }, [onReady])
  const onSwappedRef = useRef(onSwapped)
  useEffect(() => { onSwappedRef.current = onSwapped }, [onSwapped])
  const onZoomedRef = useRef(onZoomed)
  useEffect(() => { onZoomedRef.current = onZoomed }, [onZoomed])
  // Read by the key-press listener the viewer was built with.
  const keysEnabledRef = useRef(keysEnabled)
  useEffect(() => { keysEnabledRef.current = keysEnabled }, [keysEnabled])
  // Through a ref so a parent passing a fresh arrow every render neither rebuilds the viewer nor cancels a fade.
  const onErrorRef = useRef(onError)
  useEffect(() => { onErrorRef.current = onError }, [onError])

  /*
   * In swap mode the path and the heading stop being reasons to rebuild the viewer:
   * the swap effect below hands them to the live one instead. The init effect still
   * needs their latest values for its first build and for a retry, so they travel
   * through a ref. Declared before the init effect, so it is current when that runs.
   */
  const swapMode = swapTransitionMs !== undefined
  const latestRef = useRef({ panoramaPath, initialYaw, swapTransitionMs, swapZoom })
  useEffect(() => {
    latestRef.current = { panoramaPath, initialYaw, swapTransitionMs, swapZoom }
  }, [panoramaPath, initialYaw, swapTransitionMs, swapZoom])
  const buildPath = swapMode ? null : panoramaPath
  const buildYaw = swapMode ? null : initialYaw
  /** The file the live viewer is showing, or fading towards. */
  const shownPathRef = useRef<string | null>(null)
  /** Why there is no photo: it did not come, or this browser cannot draw a sphere at all. */
  const [error, setError] = useState<'photo' | 'webgl' | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [retryCount, setRetryCount] = useState(0)
  /** `viewerRef` holds a viewer that has painted. The effects below wait for it, since `ready` comes late. */
  const [ready, setReady] = useState(false)
  /** The ratio PSV picked for this device, captured before we ever lower it. */
  const nativeRatioRef = useRef<number | null>(null)
  /** Re-applies the pixel grid. Set by the pixelation effect, called by the resize observer. */
  const applyPixelateRef = useRef<() => void>(noop)
  /** True only once we have proof the drawing buffer did not shrink. */
  const [pixelateFallback, setPixelateFallback] = useState(false)

  const noMove = gamemode === 'no_move' || gamemode === 'no_move_no_zoom'
  const noZoom = gamemode === 'no_zoom' || gamemode === 'no_move_no_zoom'
  const zoomedIn = modifiers.includes('zoomed_in')

  const showFog = modifiers.includes('fog_of_war')
  // A boolean, not the array: `modifiers` is rebuilt by its callers on every render,
  // so depending on it directly would restart the effect constantly.
  const showPixelate = modifiers.includes('pixelated')

  useEffect(() => {
    if (!mountRef.current) return
    let destroyed = false
    setError(null)
    setIsLoading(true)
    setReady(false)
    // A fresh renderer means a fresh native ratio to remember.
    nativeRatioRef.current = null

    const path = buildPath ?? latestRef.current.panoramaPath
    const requestedYaw = swapMode ? latestRef.current.initialYaw : buildYaw ?? undefined
    shownPathRef.current = path

    // Remember the start yaw: the randomised one is captured once per panorama so
    // "wróć do pozycji startowej" can fly back to it later.
    if (!randomYawRef.current || randomYawRef.current.path !== path) {
      randomYawRef.current = { path, yaw: Math.random() * Math.PI * 2 }
    }
    const startYaw = requestedYaw ?? randomYawRef.current.yaw
    startPosRef.current = { yaw: startYaw, pitch: 0, zoom: null }

    const fail = (why: 'photo' | 'webgl') => {
      if (destroyed) return
      setError(why)
      setIsLoading(false)
      onErrorRef.current?.()
    }

    async function initViewer() {
      const { Viewer } = await import('@photo-sphere-viewer/core')
      await import('@photo-sphere-viewer/core/index.css')
      if (destroyed || !mountRef.current) return

      try {
        const Ctor = Viewer as unknown as PanoramaCtor
        const maxFov = zoomedIn ? FOV.closeFar : noZoom ? FOV.still : FOV.far
        const minFov = noZoom ? maxFov : zoomedIn ? FOV.close : FOV.near
        const startZoom = zoomedIn ? 0 : 50
        const fovAt = (level: number) => maxFov + (level / 100) * (minFov - maxFov)
        const times = (level: number) => tanHalf(fovAt(startZoom)) / tanHalf(fovAt(level))
        const viewer = new Ctor({
          container: mountRef.current,
          panorama: path,
          defaultYaw: startYaw,
          defaultPitch: 0,
          minFov,
          maxFov,
          defaultZoomLvl: startZoom,
          navbar: false,
          loadingImg: undefined,
          touchmoveTwoFingers: false,
          mousemove: !noMove,
          mousewheel: !noZoom,
          // 'always', not `true`: PSV only enables keys for the string values
          // (index.module.js checks `keyboard === 'always'`), and with
          // `navbar: false` there is no fullscreen button for 'fullscreen'.
          keyboard: noMove ? false : 'always',
          keyboardActions: KEYBOARD_ACTIONS,
          ...(plugins?.length ? { plugins } : {}),
        })

        // With 'always' PSV listens on the whole window and calls
        // preventDefault on arrows and +/-. Cancel its own key-press event
        // (which skips the action but leaves the DOM event alone) whenever the
        // player is typing: the versus chat box, an admin form, any input.
        // Zoom keys are dropped too when the round forbids zooming.
        viewer.addEventListener('key-press', ((ev: PsvKeypressEvent) => {
          const target = ev.originalEvent?.target
          const typing =
            target instanceof HTMLElement &&
            (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
          const zoomKey = ev.key === '+' || ev.key === '-' || ev.key === 'PageUp' || ev.key === 'PageDown'
          // Another layer took the key first (the open floor plan zooms on
          // +/-), or the screen has parked the sphere's keys for now.
          const taken = ev.originalEvent?.defaultPrevented === true
          if (typing || taken || !keysEnabledRef.current || (noZoom && zoomKey)) ev.preventDefault()
        }) as (event: never) => void)

        viewer.addEventListener('zoom-updated', (() => {
          if (!destroyed) onZoomedRef.current?.(times(viewer.getZoomLevel()))
        }) as (event: never) => void)

        // Not where labels and arrows lie on the photo: there a quick second tap means the next one of them.
        if (!noZoom && !plugins?.length) {
          viewer.addEventListener('dblclick', ((ev: PsvDoubleClickEvent) => {
            const closer = times(viewer.getZoomLevel()) <= DOUBLE_TAP.back
            const fov = (Math.atan(tanHalf(fovAt(startZoom)) / DOUBLE_TAP.times) * 360) / Math.PI
            const level = closer ? Math.min(100, ((maxFov - fov) / (maxFov - minFov)) * 100) : startZoom
            const { yaw, pitch } = closer && !noMove ? ev.data : viewer.getPosition()
            viewer.animate({ yaw, pitch, zoom: level, speed: prefersReducedMotion() ? 1 : DOUBLE_TAP.ms })
          }) as (event: never) => void)
        }

        viewer.addEventListener('ready', () => {
          if (destroyed) return
          setIsLoading(false)
          // The WebGL canvas is built from the container size at construction time.
          // Inside a flex parent that box is often still collapsing, so re-measure
          // once the browser has laid the round out, otherwise the sphere is
          // letterboxed with black bars.
          try {
            viewer.autoSize()
            requestAnimationFrame(() => { if (!destroyed) viewer.autoSize() })
          } catch { /* viewer torn down mid-frame */ }
          try {
            const start = startPosRef.current
            if (start && start.zoom === null) start.zoom = viewer.getZoomLevel()
          } catch { /* zoom unavailable: reset falls back to rotate() */ }
          setReady(true)
          onReadyRef.current?.(viewer)
        }, { once: true })

        // The first photo and every later one of a walk. The rejected promise says the same thing once more.
        viewer.addEventListener('panorama-error', () => {
          viewer.hideError()
          fail('photo')
        })
        viewer.state?.loadingPromise?.catch(noop)

        viewerRef.current = viewer
        // Without WebGL the constructor puts its message up and stops halfway.
        if (!viewer.renderer) {
          viewer.hideError()
          fail('webgl')
        }
      } catch {
        fail('photo')
      }
    }

    viewerRef.current?.destroy()
    viewerRef.current = null
    initViewer()

    return () => {
      destroyed = true
      viewerRef.current?.destroy()
      viewerRef.current = null
      setReady(false)
    }
  }, [buildPath, buildYaw, swapMode, noMove, noZoom, zoomedIn, retryCount, plugins])

  // The walk: fade the next sphere in on the viewer that is already running.
  useEffect(() => {
    const viewer = viewerRef.current
    if (!swapMode || !ready || !viewer || shownPathRef.current === panoramaPath) return
    shownPathRef.current = panoramaPath
    const { initialYaw: yaw, swapTransitionMs: ms, swapZoom: zoom } = latestRef.current
    const position = { yaw: yaw ?? 0, pitch: 0 }
    startPosRef.current = { yaw: position.yaw, pitch: 0, zoom: zoom ?? startPosRef.current?.zoom ?? null }
    let cancelled = false
    viewer
      .setPanorama(panoramaPath, {
        position,
        ...(zoom !== undefined ? { zoom } : {}),
        showLoader: false,
        transition: ms ? { speed: ms, rotation: false, effect: 'fade' } : false,
      })
      .then(
        (done) => { if (!cancelled && done) onSwappedRef.current?.(panoramaPath) },
        noop, // `panorama-error` has said it; a retry rebuilds the viewer on the latest path
      )
    return () => { cancelled = true }
  }, [swapMode, ready, panoramaPath])

  // Keep the canvas glued to the box we were given: the outer element can be
  // resized by a flex sibling growing or the paper panel below reflowing.
  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      // autoSize first: it refreshes the size three renders at, and only then is the
      // ratio we derive from the new box applied on top of it.
      try { viewerRef.current?.autoSize() } catch { /* not ready yet */ }
      // The pixel grid is a fixed column count, so a rotated phone or a reflowed panel
      // needs a new ratio. Goes through a ref so `showPixelate` never rebuilds this observer.
      applyPixelateRef.current()
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Pixelation, done by rendering the sphere into a tiny drawing buffer and letting the
  // browser blow it back up unsmoothed, rather than by filtering the finished image.
  // The canvas keeps its full CSS size, so drag and pinch stay exactly as sensitive as
  // before; only the buffer behind it shrinks, which makes this *cheaper* than not
  // pixelating. It also works wherever WebGL does, which the old `filter: url(data:…)`
  // never did: WebKit, and so every browser on iOS, refuses external filter references.
  useEffect(() => {
    const viewer = viewerRef.current
    if (!ready || !viewer || !showPixelate) return
    let cancelled = false

    const apply = () => {
      const box = mountRef.current
      if (cancelled || !box) return
      const gl = viewer.renderer?.renderer
      if (!isWebGLRendererLike(gl)) return
      // Capture the device's own ratio once. Re-reading it later would save our own
      // reduced ratio as "native" and leave the sphere permanently blurry on revert.
      if (nativeRatioRef.current === null) nativeRatioRef.current = gl.getPixelRatio()

      const target = pixelateRatio(box.clientWidth, box.clientHeight)
      if (target === null) return // Not laid out yet; the resize observer will retry.
      const ratio = Math.min(target, nativeRatioRef.current)

      // Every setPixelRatio clears the drawing buffer, so skip the no-ops the resize
      // observer would otherwise fire on any unrelated box mutation.
      if (Math.abs(gl.getPixelRatio() - ratio) > 1e-4) gl.setPixelRatio(ratio)
      gl.domElement.style.imageRendering = 'pixelated'
      // CSSOM drops a keyword it does not know, which makes this a free feature test.
      if (!gl.domElement.style.imageRendering) gl.domElement.style.imageRendering = 'crisp-edges'
      viewer.needsUpdate?.()
    }

    applyPixelateRef.current = apply
    apply()

    // One frame later the ready handler's own autoSize has settled, so this is the
    // authoritative read: did the buffer really shrink, or are we handing out the
    // modifier's XP for an effect nobody can see?
    const raf = requestAnimationFrame(() => {
      if (cancelled) return
      apply()
      const gl = viewer.renderer?.renderer
      if (!isWebGLRendererLike(gl)) {
        setPixelateFallback(true)
        return
      }
      const width = mountRef.current?.clientWidth ?? 0
      const asked = pixelateRatio(width, mountRef.current?.clientHeight ?? 0)
      // A box too small to hold the grid was deliberately left alone; that is not a failure.
      if (asked === null || asked > 0.75) return
      if (gl.domElement.width < 1 || gl.domElement.width > width * 0.75) setPixelateFallback(true)
    })

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      applyPixelateRef.current = noop
      setPixelateFallback(false)
      const gl = viewer.renderer?.renderer
      if (!isWebGLRendererLike(gl)) return
      try {
        gl.domElement.style.imageRendering = ''
        if (nativeRatioRef.current !== null) gl.setPixelRatio(nativeRatioRef.current)
        viewer.needsUpdate?.()
      } catch { /* viewer torn down first */ }
    }
  }, [ready, showPixelate])

  const resetView = useCallback(() => {
    const viewer = viewerRef.current
    const start = startPosRef.current
    if (!viewer || !start) return
    try {
      viewer.animate({
        yaw: start.yaw,
        pitch: start.pitch,
        ...(start.zoom !== null ? { zoom: start.zoom } : {}),
        speed: prefersReducedMotion() ? 1 : 700,
      })
    } catch {
      try { viewer.rotate({ yaw: start.yaw, pitch: start.pitch }) } catch { /* gone */ }
    }
  }, [])

  const resetZoom = useCallback(() => {
    const zoom = startPosRef.current?.zoom
    if (viewerRef.current && zoom != null) viewerRef.current.animate({ zoom, speed: prefersReducedMotion() ? 1 : DOUBLE_TAP.ms })
  }, [])

  useImperativeHandle(ref, () => ({ resetView, resetZoom, getViewer: () => viewerRef.current }), [resetView, resetZoom])

  const cssColorFilter = useMemo(() => {
    const filters: string[] = []
    if (modifiers.includes('grayscale')) filters.push('grayscale(100%)')
    if (modifiers.includes('inverted')) filters.push('invert(100%)')
    return filters.join(' ') || undefined
  }, [modifiers])

  const cssTransform = useMemo(() => {
    if (modifiers.includes('mirror')) return 'scaleX(-1)'
    return undefined
  }, [modifiers])

  const cssClip = useMemo(() => {
    if (modifiers.includes('cropped_view')) return 'inset(15% 20%)'
    return undefined
  }, [modifiers])

  // Two viewers can share a page (the round and its result screen), so the fallback
  // filter needs an id of its own. Stripped to word characters to stay a plain
  // CSS identifier whatever shape React's generated ids take.
  const pixelateFilterId = `gg-px-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const useFilterFallback = showPixelate && pixelateFallback
  const pixelateFallbackFilter = useFilterFallback ? `url(#${pixelateFilterId})` : undefined

  return (
    <div ref={containerRef} className={`relative h-full w-full overflow-hidden bg-[#24094a] ${className}`}>
      {/*
        One layer per modifier, and the nesting never changes shape: a layer whose
        modifier is off simply carries no style, so React never has to move `mountRef`
        and tear the sphere down. Collapsing these back into a single element is what
        broke mobile: a filter list with one unresolvable reference is dropped whole,
        so the dead pixelate filter took grayscale and inverted down with it.
        Crop outermost, so the window stays screen-fixed rather than flipping with the
        mirror; the mirror innermost, closest to the canvas it flips.
      */}
      <div className="absolute inset-0" style={{ clipPath: cssClip }}>
        {/* Colour. Never share this element with a url() reference. */}
        <div className="absolute inset-0" style={{ filter: cssColorFilter }}>
          {/* Pixelation's last resort, empty unless the drawing buffer refused to shrink. */}
          <div className="absolute inset-0" style={{ filter: pixelateFallbackFilter }}>
            <div className="absolute inset-0" style={{ transform: cssTransform }}>
              <div ref={mountRef} className="h-full w-full" />
            </div>
          </div>
        </div>
      </div>

      {/*
        Same mosaic the old code carried, but referenced from this document instead of a
        data URI. WebKit resolves same-document filter references and refuses external
        ones, which is the whole reason the previous version never fired on an iPhone.
        Zero-sized rather than `display: none`: a hidden subtree makes the filter
        unresolvable in some engines.
      */}
      {useFilterFallback && (
        <svg aria-hidden focusable="false" className="pointer-events-none absolute h-0 w-0 overflow-hidden">
          <filter id={pixelateFilterId} x="0%" y="0%" width="100%" height="100%">
            <feFlood x="4" y="4" height="2" width="2" />
            <feComposite width="16" height="16" />
            <feTile result="a" />
            <feComposite in="SourceGraphic" in2="a" operator="in" />
            <feMorphology operator="dilate" radius="8" />
          </filter>
        </svg>
      )}

      {/* Fog of War overlay: a sibling of the modifier layers, so it isn't pixelated */}
      {showFog && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse 30% 35% at 50% 50%, transparent 0%, rgba(0,0,0,0.92) 100%)',
            zIndex: 5,
          }}
        />
      )}

      {loader && isLoading && !error && (
        <div className="gg wp2-photo" style={{ zoom: scale }} role="status">
          <span aria-hidden className="wp2-wait"><span className="ic ic-pin" /></span>
          <span className="stks"><span className="tp">Wczytuję zdjęcie</span></span>
        </div>
      )}

      {error && (
        <div className="gg wp2-photo" style={{ zoom: scale }} role="alert">
          <div className="card2 wp2-lost">
            <h2>{error === 'webgl' ? 'Tu nie da się pokazać zdjęcia' : 'Zdjęcie się nie wczytało'}</h2>
            <p>{error === 'webgl' ? 'Ta przeglądarka nie ma włączonego WebGL. Włącz w ustawieniach akcelerację sprzętową albo zagraj w innej.' : 'Sprawdź internet i spróbuj jeszcze raz.'}</p>
            <Btn tone="y" onClick={() => { setError(null); setRetryCount((c) => c + 1) }}>Spróbuj jeszcze raz</Btn>
          </div>
        </div>
      )}
    </div>
  )
}
