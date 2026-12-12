'use client'

import { useCallback, useMemo, useState } from 'react'
import { MarkersPlugin } from '@photo-sphere-viewer/markers-plugin'
import '@photo-sphere-viewer/markers-plugin/index.css'
import PanoramaViewer, { type PanoramaInstance } from '@/features/game/PanoramaViewer'
import { viewerPanoramaUrl } from '@/features/game/panoramaVariant'
import FloorPlanMap from '@/features/game/FloorPlanMap'
import { GGMeta } from '@/components/gg'
import { floorLabel, type Building, type Floor } from '@/lib/constants'
import type { RoundResult } from '@/features/game/useGameStore'

/**
 * The payoff. What you were actually looking at, and where it was.
 *
 * For the whole run the panorama is nine ragged pieces of one square and the
 * plan is a place to put a pin. Both of those are deliberately partial views,
 * and a daily that never resolves them teaches nobody the building — which is
 * the thing this game is for. So the moment the attempt settles:
 *
 *   360    the entire sphere, opened facing the crop the pieces came from, with
 *          that window outlined on it. "Oh — it was the window behind you."
 *   Plan   your pin and the answer on the same floor, the way a finished round
 *          already shows them.
 *
 * ── Why tabs rather than both at once ──────────────────────────────────────
 * This is played on a phone. Two 60vh panels stacked means neither is big
 * enough to read and the result card is pushed off the screen; side by side is
 * a desktop layout that a 390px viewport turns into two 190px columns. One at a
 * time, full width, is the only version that works on the device most of these
 * runs happen on.
 *
 * ── Why FloorPlanMap and PanoramaViewer, not new ones ──────────────────────
 * Both already own the parts that are easy to get wrong: the pin pair and the
 * distance line here, the dynamic three.js import and the double `autoSize()`
 * there. `FloorPlanMap` in particular already handles being mounted inside a
 * hidden tab, which is exactly the case below.
 */

export interface RevealCropDTO {
  yaw: number
  pitch: number
  left: number
  top: number
  size: number
  panoWidth: number
  panoHeight: number
}

export interface RevealDTO {
  panoramaUrl: string
  name: string
  building: string
  floor: number
  x: number
  y: number
  crop: RevealCropDTO | null
}

export interface RevealGuess {
  x: number
  y: number
  floor: number
  score: number
}

export interface PuzzleRevealProps {
  reveal: RevealDTO
  /** The guess the score came from. Absent only on a day that settled without one. */
  bestGuess?: RevealGuess | null
  className?: string
}

type Tab = 'sphere' | 'map'

const TAB =
  'flex-1 cursor-pointer border-[3px] border-[var(--gg-edge)] px-3 py-2.5 font-display text-[13px] uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)] sm:text-[14px]'

/** Points along one edge of the crop, in panorama pixels. */
function edge(
  from: [number, number],
  to: [number, number],
  steps: number,
): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i < steps; i++) {
    const t = i / steps
    out.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t])
  }
  return out
}

export default function PuzzleReveal({ reveal, bestGuess, className = '' }: PuzzleRevealProps) {
  const [tab, setTab] = useState<Tab>('sphere')

  // Referentially stable, or PanoramaViewer's init effect tears the sphere down
  // on every render — see the `plugins` prop's note there.
  const plugins = useMemo(() => [MarkersPlugin], [])

  /**
   * The crop's outline, subdivided.
   *
   * Four corners would be wrong: the plugin draws straight lines between
   * consecutive points, and a 90 degree edge on a sphere is a curve. Ten points
   * an edge is indistinguishable from the real thing at any zoom the viewer
   * allows.
   */
  const outline = useMemo<[number, number][] | null>(() => {
    const c = reveal.crop
    if (!c) return null
    const x0 = c.left
    const y0 = c.top
    const x1 = c.left + c.size
    const y1 = c.top + c.size
    return [
      ...edge([x0, y0], [x1, y0], 10),
      ...edge([x1, y0], [x1, y1], 10),
      ...edge([x1, y1], [x0, y1], 10),
      ...edge([x0, y1], [x0, y0], 10),
    ]
  }, [reveal.crop])

  const handleReady = useCallback((viewer: PanoramaInstance) => {
    const crop = reveal.crop
    try {
      // `initialYaw` already aimed the camera horizontally; this adds the pitch,
      // which the viewer takes no prop for.
      if (crop) viewer.rotate({ yaw: crop.yaw, pitch: crop.pitch })
      // Fully zoomed out, so the whole crop is inside the first frame rather
      // than something you have to go looking for.
      viewer.zoom(0)
    } catch { /* torn down mid-frame */ }

    if (!outline) return
    const plugin = viewer.getPlugin?.<MarkersPlugin>(MarkersPlugin)
    if (!plugin) return
    plugin.clearMarkers()
    plugin.addMarker({
      id: 'puzzle-crop',
      polygonPixels: outline,
      svgStyle: {
        fill: 'rgba(255, 61, 154, 0.14)',
        stroke: '#FF3D9A',
        strokeWidth: '4px',
        strokeDasharray: '14,10',
      },
      tooltip: 'Stąd pochodziły kawałki',
    })
  }, [reveal.crop, outline])

  /**
   * The finished round, in the shape `FloorPlanMap` already draws.
   *
   * With no stored guess the guessed floor is deliberately -1: the map only
   * draws the "Ty" pin when `guessedFloor` matches the floor on screen, so an
   * impossible floor means no pin, rather than a pin sitting on the answer
   * pretending the player put it there.
   */
  const result: RoundResult = useMemo(() => ({
    roundNumber: 1,
    score: bestGuess?.score ?? 0,
    distance: null,
    wrongFloor: bestGuess ? bestGuess.floor !== reveal.floor : false,
    correctX: reveal.x,
    correctY: reveal.y,
    correctFloor: reveal.floor,
    correctBuilding: reveal.building as Building,
    correctName: reveal.name,
    guessedX: bestGuess?.x ?? reveal.x,
    guessedY: bestGuess?.y ?? reveal.y,
    guessedFloor: bestGuess?.floor ?? -1,
    guessedBuilding: (reveal.building as Building) ?? 'WF-1',
  }), [reveal, bestGuess])

  return (
    <div className={`flex w-full flex-col gap-2 ${className}`}>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('sphere')}
          className={`${TAB} ${tab === 'sphere' ? 'bg-[var(--gg-cyan)]' : 'bg-[var(--gg-paper)] opacity-70'}`}
        >
          Cała panorama
        </button>
        <button
          type="button"
          onClick={() => setTab('map')}
          className={`${TAB} ${tab === 'map' ? 'bg-[var(--gg-cyan)]' : 'bg-[var(--gg-paper)] opacity-70'}`}
        >
          Gdzie to było
        </button>
      </div>

      {/* Both stay mounted: a sphere is 1.5 MB and re-fetching it every time the
          player flicks back is rude on a phone data plan. */}
      <div className={tab === 'sphere' ? 'block' : 'hidden'}>
        <div className="relative h-[min(58vh,460px)] w-full border-[3px] border-[var(--gg-edge)] bg-[#1B1524] shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]">
          <PanoramaViewer
            panoramaPath={viewerPanoramaUrl(reveal.panoramaUrl)}
            plugins={plugins}
            initialYaw={reveal.crop?.yaw ?? 0}
            onReady={handleReady}
            className="h-full w-full"
          />
          <span className="pointer-events-none absolute left-2 top-2 z-10 -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2 py-[3px] font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
            {reveal.name}
          </span>
        </div>
        <GGMeta className="dark mt-1 block text-center">
          {reveal.crop
            ? 'Różowa ramka to fragment, który układałeś · obracaj palcem'
            : 'Obracaj palcem, żeby rozejrzeć się dookoła'}
        </GGMeta>
      </div>

      <div className={tab === 'map' ? 'block' : 'hidden'}>
        <div className="h-[min(58vh,460px)] w-full">
          <FloorPlanMap
            onGuess={() => {}}
            hasGuessed
            result={result}
            className="h-full w-full shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]"
          />
        </div>
        <GGMeta className="dark mt-1 block text-center">
          {reveal.name} · {floorLabel(reveal.building as Building, reveal.floor as Floor)}
        </GGMeta>
      </div>
    </div>
  )
}
