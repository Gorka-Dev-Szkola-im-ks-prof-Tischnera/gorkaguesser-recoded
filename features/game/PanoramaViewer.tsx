'use client'

import { useEffect, useRef, useMemo, useState, useCallback, useImperativeHandle, type Ref } from 'react'
import { ggArt } from '@/lib/ggAssets'
import type { ModifierKey } from '@/lib/gameSettings'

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
}

/**
 * The constructor options we pass. photo-sphere-viewer's own `ViewerConfig` is
 * stricter than the runtime accepts (it rejects `loadingImg: undefined`), so
 * this narrow shape is what the component actually relies on — it keeps the
 * call site type-checked without an `any` cast.
 */
interface PanoramaConfig {
  container: HTMLElement
  panorama: string
  defaultYaw: number
  defaultPitch: number
  minFov: number
  maxFov: number
  navbar: boolean
  loadingImg: undefined
  touchmoveTwoFingers: boolean
  mousemove: boolean
  mousewheel: boolean
  keyboard: boolean
  /**
   * Plugin constructors, or [constructor, config] pairs, exactly as
   * photo-sphere-viewer takes them. `unknown[]` rather than the real type for
   * the reason given on `getPlugin` above.
   */
  plugins?: unknown[]
}

type PanoramaCtor = new (config: PanoramaConfig) => PanoramaInstance

/** Imperative handle — `ref.current.resetView()` flies back to the round's start. */
export interface PanoramaViewerHandle {
  /** Wraca kamerą do pozycji startowej rundy. */
  resetView: () => void
  /** Surowa instancja podglądu, jeśli jest już gotowa. */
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
   * Must be referentially stable — it is a dependency of the init effect, and a
   * fresh array every render would tear the viewer down on every render.
   */
  plugins?: unknown[]
  /** React 19 ref-as-prop — gives the parent `resetView()`. */
  ref?: Ref<PanoramaViewerHandle>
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
  ref,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mountRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<PanoramaInstance | null>(null)
  /** Where the camera started this round — what "reset view" returns to. */
  const startPosRef = useRef<{ yaw: number; pitch: number; zoom: number | null } | null>(null)
  /** The randomised yaw, remembered per panorama so a re-init keeps the same start. */
  const randomYawRef = useRef<{ path: string; yaw: number } | null>(null)
  const onReadyRef = useRef(onReady)
  useEffect(() => { onReadyRef.current = onReady }, [onReady])
  const [hasError, setHasError] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [retryCount, setRetryCount] = useState(0)

  const noMove = gamemode === 'no_move' || gamemode === 'no_move_no_zoom'
  const noZoom = gamemode === 'no_zoom' || gamemode === 'no_move_no_zoom'

  useEffect(() => {
    if (!mountRef.current) return
    let destroyed = false
    setHasError(false)
    setIsLoading(true)

    // Remember the start yaw: the randomised one is captured once per panorama so
    // "wróć do pozycji startowej" can fly back to it later.
    if (!randomYawRef.current || randomYawRef.current.path !== panoramaPath) {
      randomYawRef.current = { path: panoramaPath, yaw: Math.random() * Math.PI * 2 }
    }
    const startYaw = initialYaw ?? randomYawRef.current.yaw
    startPosRef.current = { yaw: startYaw, pitch: 0, zoom: null }

    async function initViewer() {
      const { Viewer } = await import('@photo-sphere-viewer/core')
      await import('@photo-sphere-viewer/core/index.css')
      if (destroyed || !mountRef.current) return

      try {
        const Ctor = Viewer as unknown as PanoramaCtor
        const viewer = new Ctor({
          container: mountRef.current,
          panorama: panoramaPath,
          defaultYaw: startYaw,
          defaultPitch: 0,
          minFov: noZoom ? 70 : 30,
          maxFov: noZoom ? 70 : 90,
          navbar: false,
          loadingImg: undefined,
          touchmoveTwoFingers: false,
          mousemove: !noMove,
          mousewheel: !noZoom,
          keyboard: !noMove,
          ...(plugins?.length ? { plugins } : {}),
        })

        viewer.addEventListener('ready', () => {
          if (destroyed) return
          setIsLoading(false)
          // The WebGL canvas is built from the container size at construction time.
          // Inside a flex parent that box is often still collapsing, so re-measure
          // once the browser has laid the round out — otherwise the sphere is
          // letterboxed with black bars.
          try {
            viewer.autoSize()
            requestAnimationFrame(() => { if (!destroyed) viewer.autoSize() })
          } catch { /* viewer torn down mid-frame */ }
          try {
            const start = startPosRef.current
            if (start && start.zoom === null) start.zoom = viewer.getZoomLevel()
          } catch { /* zoom unavailable — reset falls back to rotate() */ }
          onReadyRef.current?.(viewer)
        }, { once: true })

        viewer.addEventListener('error', () => {
          if (!destroyed) {
            setHasError(true)
            setIsLoading(false)
            onError?.()
          }
        }, { once: true })

        viewerRef.current = viewer
      } catch {
        if (!destroyed) {
          setHasError(true)
          setIsLoading(false)
          onError?.()
        }
      }
    }

    viewerRef.current?.destroy()
    viewerRef.current = null
    initViewer()

    return () => {
      destroyed = true
      viewerRef.current?.destroy()
      viewerRef.current = null
    }
  }, [panoramaPath, noMove, noZoom, initialYaw, retryCount, plugins])

  // Keep the canvas glued to the box we were given — the outer element can be
  // resized by a flex sibling growing or the paper panel below reflowing.
  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      try { viewerRef.current?.autoSize() } catch { /* not ready yet */ }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const resetView = useCallback(() => {
    const viewer = viewerRef.current
    const start = startPosRef.current
    if (!viewer || !start) return
    try {
      viewer.animate({
        yaw: start.yaw,
        pitch: start.pitch,
        ...(start.zoom !== null ? { zoom: start.zoom } : {}),
        speed: 700,
      })
    } catch {
      try { viewer.rotate({ yaw: start.yaw, pitch: start.pitch }) } catch { /* gone */ }
    }
  }, [])

  useImperativeHandle(ref, () => ({ resetView, getViewer: () => viewerRef.current }), [resetView])

  // Build CSS filter string for non-pixelation filters (grayscale/inverted)
  const cssFilterBasic = useMemo(() => {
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

  const showFog = modifiers.includes('fog_of_war')
  const showPixelate = modifiers.includes('pixelated')

  // Pixelation filter applied on a wrapper div (not the WebGL container directly)
  // so it works on mobile Safari where url(#id) filters on WebGL canvases are unreliable.
  // The inline data-URI SVG filter avoids DOM-reference issues on mobile WebKit.
  const pixelateUri = showPixelate
    ? "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='p' x='0%25' y='0%25' width='100%25' height='100%25'%3E%3CfeFlood x='4' y='4' height='2' width='2'/%3E%3CfeComposite width='16' height='16'/%3E%3CfeTile result='a'/%3E%3CfeComposite in='SourceGraphic' in2='a' operator='in'/%3E%3CfeMorphology operator='dilate' radius='8'/%3E%3C/filter%3E%3C/svg%3E#p\")"
    : undefined

  const wrapperFilter = [pixelateUri, cssFilterBasic].filter(Boolean).join(' ') || undefined

  return (
    <div ref={containerRef} className={`relative h-full w-full overflow-hidden bg-[#1B1524] ${className}`}>
      {/* Dot wall — visible in the gaps while the sphere paints in */}
      <span aria-hidden className="gg-dots pointer-events-none absolute inset-0" />

      {/* Viewer wrapper — filter applied here so it covers the GPU-composited WebGL child */}
      <div
        className="absolute inset-0"
        style={{
          filter: wrapperFilter,
          transform: cssTransform,
          clipPath: cssClip,
        }}
      >
        <div ref={mountRef} className="h-full w-full" />
      </div>

      {/* Fog of War overlay — sits outside the filter wrapper so it isn't pixelated */}
      {showFog && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse 30% 35% at 50% 50%, transparent 0%, rgba(0,0,0,0.92) 100%)',
            zIndex: 5,
          }}
        />
      )}

      {/* Vignette — the design frames every panorama with an inset ink glow */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ boxShadow: 'inset 0 0 140px rgb(0 0 0 / 0.7)', zIndex: 6 }}
      />

      {/* Loading */}
      {isLoading && !hasError && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-[#1B1524]">
          <span aria-hidden className="gg-dots pointer-events-none absolute inset-0" />
          <div
            className="relative h-10 w-10 border-[3px] border-[var(--gg-rule)] border-t-[var(--gg-pink)]"
            style={{ animation: 'ggspin 0.8s linear infinite' }}
          />
          <span className="gg-meta relative">Ładowanie panoramy</span>
        </div>
      )}

      {/* Error overlay */}
      {hasError && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#1B1524] p-5">
          <span aria-hidden className="gg-dots pointer-events-none absolute inset-0" />
          <div className="gg-surface relative flex max-w-xs -rotate-1 flex-col items-center gap-3 p-5 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ggArt('blobSad')}
              alt=""
              aria-hidden
              draggable={false}
              width={76}
              height={76}
              className="w-[76px] select-none object-contain"
              style={{ filter: 'drop-shadow(3px 4px 0 rgb(0 0 0 / 0.35))' }}
            />
            <p className="m-0 font-ui text-sm font-bold text-[var(--gg-ink)]">
              Nie udało się załadować panoramy
            </p>
            <button
              type="button"
              onClick={() => { setHasError(false); setRetryCount((c) => c + 1) }}
              className="gg-submit px-5 py-2.5 text-sm"
            >
              Spróbuj ponownie
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
