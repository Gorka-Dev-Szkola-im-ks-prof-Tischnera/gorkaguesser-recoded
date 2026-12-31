'use client'

import '@photo-sphere-viewer/markers-plugin/index.css'

import { useCallback, useMemo } from 'react'
import { MarkersPlugin } from '@photo-sphere-viewer/markers-plugin'
import { useDialog } from '@/components/redesign/useDialog'
import { useLayout } from '@/components/redesign/useLayout'
import PanoramaViewer, { type PanoramaInstance } from '@/features/game/PanoramaViewer'
import { viewerPanoramaUrl } from '@/features/game/panoramaVariant'
import type { PuzzleRevealDTO, RevealCrop } from '@/lib/puzzleReveal'

/**
 * The edge of the cut-out as directions to look in. Its pixels would not do: they count on the original photo, and a phone loads a smaller
 * copy. A straight edge of the photo is a curve on a sphere, so ten points stand on each side.
 */
function outline({ left, top, size, panoWidth, panoHeight }: RevealCrop): [number, number][] {
  const corners = [[0, 0], [1, 0], [1, 1], [0, 1]]
  return corners.flatMap(([x, y], k) => {
    const [nx, ny] = corners[(k + 1) % 4]
    return Array.from({ length: 10 }, (_, n): [number, number] => {
      const across = (left + size * (x + ((nx - x) * n) / 10)) / panoWidth
      const down = (top + size * (y + ((ny - y) * n) / 10)) / panoHeight
      return [(across * 2 - 1) * Math.PI, (0.5 - down) * Math.PI]
    })
  })
}

/** The photo the pieces came from, to look around in: opened at the cut-out, which has a dashed edge. */
export default function PuzzleSphere({ reveal, onClose }: { reveal: PuzzleRevealDTO; onClose: () => void }) {
  const dialog = useDialog(onClose)
  const { zoom } = useLayout()
  // the viewer is built anew when either of these changes
  const plugins = useMemo(() => [MarkersPlugin], [])
  const { crop } = reveal
  const ready = useCallback((viewer: PanoramaInstance) => {
    if (!crop) return
    viewer.rotate({ yaw: crop.yaw, pitch: crop.pitch })
    viewer.zoom(0)
    viewer.getPlugin?.<MarkersPlugin>(MarkersPlugin)?.addMarker({
      id: 'cut-out',
      polygon: outline(crop),
      svgStyle: { fill: 'rgba(255, 61, 154, .06)', stroke: '#ff3d9a', strokeWidth: '4px', strokeDasharray: '14,10' },
    })
  }, [crop])

  return (
    <div ref={dialog} className="xw wp10-xw" role="dialog" aria-modal="true" aria-label={`Widok 360: ${reveal.name}`}>
      {/* the viewer counts in the pixels of the window: the zoom of the layout is taken off it */}
      <div className="wp10-fill" style={{ zoom: 1 / zoom, isolation: 'isolate' }}><PanoramaViewer panoramaPath={viewerPanoramaUrl(reveal.panoramaUrl)} plugins={plugins} initialYaw={crop?.yaw ?? 0} onReady={ready} /></div>
      <div className="xwin wp10-win">
        <button type="button" className="hx" aria-label="Zamknij widok 360" onClick={onClose}><span aria-hidden className="ic i-cross" /></button>
        <div className="stks xfree"><span className="tp">{crop ? 'Różowa ramka to Twoje kawałki' : reveal.name}</span></div>
      </div>
    </div>
  )
}
