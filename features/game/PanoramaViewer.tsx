'use client'

import { useEffect, useRef } from 'react'

interface Props {
  panoramaPath: string
  className?: string
}

export default function PanoramaViewer({ panoramaPath, className = '' }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<{ destroy: () => void } | null>(null)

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
        defaultYaw: 0,
        defaultPitch: 0,
        minFov: 30,
        maxFov: 90,
        navbar: false,
        loadingImg: undefined,
        touchmoveTwoFingers: false,
      })

      viewerRef.current = viewer
    }

    viewerRef.current?.destroy()
    viewerRef.current = null
    initViewer()

    return () => {
      destroyed = true
      viewerRef.current?.destroy()
      viewerRef.current = null
    }
  }, [panoramaPath])

  return (
    <div
      ref={containerRef}
      className={`w-full h-full bg-slate-900 ${className}`}
      style={{ minHeight: '300px' }}
    />
  )
}
