'use client'

import { useEffect, useRef, useMemo } from 'react'
import type { ModifierKey } from '@/lib/gameSettings'

interface Props {
  panoramaPath: string
  className?: string
  modifiers?: ModifierKey[]
  gamemode?: 'standard' | 'no_move' | 'no_zoom' | 'no_move_no_zoom'
}

export default function PanoramaViewer({ panoramaPath, className = '', modifiers = [], gamemode = 'standard' }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<{ destroy: () => void; zoom: (v: number) => void } | null>(null)

  const noMove = gamemode === 'no_move' || gamemode === 'no_move_no_zoom'
  const noZoom = gamemode === 'no_zoom' || gamemode === 'no_move_no_zoom'

  useEffect(() => {
    if (!containerRef.current) return
    let destroyed = false

    async function initViewer() {
      const { Viewer } = await import('@photo-sphere-viewer/core')
      await import('@photo-sphere-viewer/core/index.css')
      if (destroyed || !containerRef.current) return

      const viewer = new Viewer({
        container: containerRef.current,
        panorama: panoramaPath,
        defaultYaw: Math.random() * Math.PI * 2,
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

      viewerRef.current = viewer as any
    }

    viewerRef.current?.destroy()
    viewerRef.current = null
    initViewer()

    return () => {
      destroyed = true
      viewerRef.current?.destroy()
      viewerRef.current = null
    }
  }, [panoramaPath, noMove, noZoom])

  // Build CSS filter string from active modifiers
  const cssFilter = useMemo(() => {
    const filters: string[] = []
    if (modifiers.includes('grayscale')) filters.push('grayscale(100%)')
    if (modifiers.includes('inverted')) filters.push('invert(100%)')
    if (modifiers.includes('pixelated')) filters.push('blur(0px)')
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

  return (
    <div className={`relative w-full h-full bg-slate-900 overflow-hidden ${className}`} style={{ minHeight: '300px' }}>
      {/* SVG pixelation filter */}
      {showPixelate && (
        <svg className="absolute w-0 h-0" aria-hidden>
          <defs>
            <filter id="ggPixelate" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
              <feFlood x="4" y="4" height="2" width="2" />
              <feComposite width="16" height="16" />
              <feTile result="a" />
              <feComposite in="SourceGraphic" in2="a" operator="in" />
              <feMorphology operator="dilate" radius="8" />
            </filter>
          </defs>
        </svg>
      )}

      {/* Panorama container */}
      <div
        ref={containerRef}
        className="w-full h-full"
        style={{
          filter: showPixelate
            ? `url(#ggPixelate)${cssFilter ? ' ' + cssFilter : ''}`
            : cssFilter,
          transform: cssTransform,
          clipPath: cssClip,
          minHeight: '300px',
        }}
      />

      {/* Fog of War overlay */}
      {showFog && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse 30% 35% at 50% 50%, transparent 0%, rgba(0,0,0,0.92) 100%)',
            zIndex: 5,
          }}
        />
      )}
    </div>
  )
}
