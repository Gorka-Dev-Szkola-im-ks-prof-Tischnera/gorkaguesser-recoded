'use client'

import { useEffect, useRef, useMemo, useState } from 'react'
import { ggArt } from '@/lib/ggAssets'
import type { ModifierKey } from '@/lib/gameSettings'

interface Props {
  panoramaPath: string
  className?: string
  modifiers?: ModifierKey[]
  gamemode?: 'standard' | 'no_move' | 'no_zoom' | 'no_move_no_zoom'
  initialYaw?: number
  onError?: () => void
}

export default function PanoramaViewer({ panoramaPath, className = '', modifiers = [], gamemode = 'standard', initialYaw, onError }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<{ destroy: () => void; zoom: (v: number) => void } | null>(null)
  const [hasError, setHasError] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [retryCount, setRetryCount] = useState(0)

  const noMove = gamemode === 'no_move' || gamemode === 'no_move_no_zoom'
  const noZoom = gamemode === 'no_zoom' || gamemode === 'no_move_no_zoom'

  useEffect(() => {
    if (!containerRef.current) return
    let destroyed = false
    setHasError(false)
    setIsLoading(true)

    async function initViewer() {
      const { Viewer } = await import('@photo-sphere-viewer/core')
      await import('@photo-sphere-viewer/core/index.css')
      if (destroyed || !containerRef.current) return

      try {
        const viewer = new Viewer({
          container: containerRef.current,
          panorama: panoramaPath,
          defaultYaw: initialYaw ?? (Math.random() * Math.PI * 2),
          defaultPitch: 0,
          minFov: noZoom ? 70 : 30,
          maxFov: noZoom ? 70 : 90,
          navbar: false,
          loadingImg: undefined,
          touchmoveTwoFingers: false,
          mousemove: !noMove,
          mousewheel: !noZoom,
          keyboard: !noMove,
        } as any)

        ;(viewer as any).addEventListener('ready', () => {
          if (!destroyed) setIsLoading(false)
        }, { once: true })

        ;(viewer as any).addEventListener('error', () => {
          if (!destroyed) {
            setHasError(true)
            setIsLoading(false)
            onError?.()
          }
        }, { once: true })

        viewerRef.current = viewer as any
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
  }, [panoramaPath, noMove, noZoom, initialYaw, retryCount])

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
    <div className={`relative h-full w-full overflow-hidden bg-[#1B1524] ${className}`} style={{ minHeight: '300px' }}>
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
        <div ref={containerRef} className="w-full h-full" style={{ minHeight: '300px' }} />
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
