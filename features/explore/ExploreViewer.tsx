'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MarkersPlugin, type MarkerConfig } from '@photo-sphere-viewer/markers-plugin'
import '@photo-sphere-viewer/markers-plugin/index.css'
import PanoramaViewer, { type PanoramaInstance } from '@/features/game/PanoramaViewer'
import { GGMeta } from '@/components/gg'
import { ggIcon } from '@/lib/ggAssets'
import {
  ROOM_TYPES,
  ROOM_TYPE_META,
  type ExploreNeighbourDTO,
  type ExplorePanoramaDTO,
  type PanoramaHotspotDTO,
  type RoomType,
} from '@/lib/mapAreas'
import { MAP_PIXELS_PER_METER, floorLabel, type Building, type Floor } from '@/lib/constants'

/* eslint-disable @next/next/no-img-element -- flat design art from /public at a
   fixed size; the optimiser adds a request per glyph for no benefit. */

/**
 * Standing inside a 360, the way a map app does it.
 *
 * Three things sit on top of the sphere:
 *
 *   header    which room this is, and what is in it
 *   markers   labels an admin dropped while looking at something
 *   arrows    the neighbouring 360s on this floor, along the bottom
 *
 * ── Why it wraps PanoramaViewer instead of replacing it ────────────────────
 * `features/game/PanoramaViewer.tsx` already owns the parts that are easy to get
 * wrong: the dynamic import that keeps three.js out of the server bundle, the
 * double `autoSize()` that stops the sphere being letterboxed inside a flex
 * parent, the ResizeObserver, the retry card. None of that is about the game, so
 * duplicating it here would mean two copies of the same bug fixes.
 *
 * The markers plugin is passed in as a prop, so the game — which does not use
 * labels — never loads it.
 *
 * ── Why the arrows are laid out by map bearing ─────────────────────────────
 * The neighbours come from `neighboursOf`, which is nearest-on-this-floor rather
 * than an admin-authored graph. A graph is a second content job on top of the
 * descriptions this feature is already waiting for, and on a plan where each
 * photo is a few metres from the next, the nearest few ARE the ones you can walk
 * to. When the panorama has a `northYaw` the strip counter-rotates with the live
 * camera so "left" on screen really is left; without one it stays map-oriented,
 * which is still readable because every arrow is labelled.
 */

export interface ExploreViewerProps {
  panorama: ExplorePanoramaDTO
  hotspots: PanoramaHotspotDTO[]
  neighbours: ExploreNeighbourDTO[]
  /** Names for the neighbour chips, resolved by the page from its full list. */
  onWalk: (panoramaId: number) => void
  onClose?: () => void
  /** Admin only — placing a label. Absent for everyone else. */
  onAddHotspot?: (spot: { yaw: number; pitch: number; name: string; description: string; roomType: RoomType }) => Promise<void>
  onDeleteHotspot?: (id: number) => Promise<void>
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
 * unreadable on the one button that sits on `--gg-paper` — in the dark theme
 * that token is #150f21, so the button was a flat block with no visible text.
 * Every caller now states its own background and the ink that goes with it.
 */
const BTN =
  'cursor-pointer border-2 border-[var(--gg-edge)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] disabled:cursor-not-allowed disabled:opacity-50'

/** The marker bubble, as an HTML string — this is what the plugin renders. */
function markerHtml(spot: PanoramaHotspotDTO): string {
  const meta = ROOM_TYPE_META[spot.roomType] ?? ROOM_TYPE_META.other
  // Escaped because a room name is admin-written free text and this is innerHTML.
  const safe = spot.name.replace(/[&<>"]/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)
  return (
    `<span style="` +
    `display:inline-block;white-space:nowrap;padding:3px 8px;` +
    `border:2px solid var(--gg-edge,#140B20);border-radius:3px;` +
    `background:${meta.colour};color:${meta.ink};` +
    `font-family:var(--font-mono,monospace);font-size:10px;font-weight:700;` +
    `letter-spacing:1px;text-transform:uppercase;` +
    `box-shadow:2px 2px 0 rgb(0 0 0 / 0.45);"` +
    `>${safe}</span>`
  )
}

export default function ExploreViewer({
  panorama,
  hotspots,
  neighbours,
  onWalk,
  onClose,
  onAddHotspot,
  onDeleteHotspot,
  className = '',
}: ExploreViewerProps) {
  const viewerRef = useRef<PanoramaInstance | null>(null)
  const [placing, setPlacing] = useState(false)
  const [draft, setDraft] = useState<HotspotDraft | null>(null)
  const [saving, setSaving] = useState(false)
  /** Live camera yaw, used to rotate the arrow strip. Only read when calibrated. */
  const [yaw, setYaw] = useState(0)
  const [selected, setSelected] = useState<PanoramaHotspotDTO | null>(null)

  // Referentially stable, or PanoramaViewer's init effect would tear the sphere
  // down on every render — see the `plugins` prop's note.
  const plugins = useMemo(() => [MarkersPlugin], [])

  const markers = useCallback((viewer: PanoramaInstance) => {
    return viewer.getPlugin?.<MarkersPlugin>(MarkersPlugin) ?? null
  }, [])

  /** Repaint every label. Cheap — there are a handful per sphere. */
  const drawMarkers = useCallback(() => {
    const plugin = viewerRef.current ? markers(viewerRef.current) : null
    if (!plugin) return
    plugin.clearMarkers()
    for (const spot of hotspots) {
      plugin.addMarker({
        id: `hotspot-${spot.id}`,
        position: { yaw: spot.yaw, pitch: spot.pitch },
        html: markerHtml(spot),
        anchor: 'bottom center',
        tooltip: spot.description || undefined,
        // The bubble sizes itself to its text; a fixed size would clip a long
        // room name or pad a short one.
        style: { cursor: 'pointer' },
      } as MarkerConfig)
    }
  }, [hotspots, markers])

  const handleReady = useCallback((viewer: PanoramaInstance) => {
    viewerRef.current = viewer
    drawMarkers()
  }, [drawMarkers])

  // Redraw when the labels change — a new one saved, or a walk to another sphere.
  useEffect(() => { drawMarkers() }, [drawMarkers])

  /* Clicking the sphere. In placing mode it opens the draft form at the exact
     direction that was clicked; otherwise it does nothing, so a stray tap while
     looking around never starts an edit. */
  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer) return

    const onClick = (e: never) => {
      const data = (e as unknown as { data?: { yaw?: number; pitch?: number } }).data
      if (!placing || !onAddHotspot || typeof data?.yaw !== 'number') return
      setDraft({ yaw: data.yaw, pitch: data.pitch ?? 0, name: '', description: '', roomType: 'classroom' })
      setPlacing(false)
    }
    const onSelect = (e: never) => {
      const id = (e as unknown as { marker?: { id?: string } }).marker?.id
      const found = hotspots.find((h) => `hotspot-${h.id}` === id)
      if (found) setSelected(found)
    }
    const onMove = () => {
      // Only when calibrated: without a northYaw the strip is map-oriented and
      // re-rendering it on every camera frame would be pure waste.
      if (panorama.northYaw === null) return
      try { setYaw(viewer.getPosition().yaw) } catch { /* torn down mid-frame */ }
    }

    viewer.addEventListener('click', onClick)
    viewer.addEventListener('select-marker', onSelect)
    viewer.addEventListener('position-updated', onMove)
    return () => {
      viewer.removeEventListener('click', onClick)
      viewer.removeEventListener('select-marker', onSelect)
      viewer.removeEventListener('position-updated', onMove)
    }
  }, [placing, onAddHotspot, hotspots, panorama.northYaw])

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

  /** Where to point an arrow, once the camera is taken into account. */
  function arrowAngle(bearing: number): number {
    if (panorama.northYaw === null) return bearing
    return bearing - (yaw - panorama.northYaw)
  }

  return (
    <div className={`relative flex flex-col overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[#1B1524] ${className}`}>
      {/* Header — which room this is. Above the sphere rather than floating on
          it, so a long description never covers the view. */}
      <div className="flex flex-none items-start gap-2 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="m-0 truncate font-display text-[16px] uppercase tracking-[1px] text-white">
            {panorama.name}
          </p>
          {panorama.description ? (
            <p className="m-0 mt-0.5 line-clamp-2 font-ui text-[12px] leading-snug text-[#B7A8C9]">
              {panorama.description}
            </p>
          ) : (
            <GGMeta className="mt-0.5 block">
              {panorama.building} · {floorLabel(panorama.building as Building, panorama.floor as Floor)}
            </GGMeta>
          )}
        </div>
        <span className="mt-0.5 flex-none border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#141118]">
          {floorLabel(panorama.building as Building, panorama.floor as Floor)}
        </span>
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
          plugins={plugins}
          onReady={handleReady}
          className="h-full w-full"
        />

        {placing && (
          <div className="pointer-events-none absolute inset-x-0 top-2 z-10 flex justify-center">
            <span className="gg-tape bg-[var(--gg-pink)] text-white">
              Kliknij miejsce, które chcesz opisać
            </span>
          </div>
        )}

        {onAddHotspot && !draft && (
          <button
            type="button"
            onClick={() => setPlacing((v) => !v)}
            className={`absolute right-2 top-2 z-10 ${BTN} text-[#141118] ${placing ? 'bg-[var(--gg-yellow)]' : 'bg-[var(--gg-lime)]'}`}
          >
            {placing ? 'Anuluj' : '+ Etykieta'}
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
              placeholder="Opis — kto tu uczy, co się tu dzieje"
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

      {/* The walk. Arrows along the foot of the sphere, like a map app.
          `flex-none` plus a scrolling row, and a 44px-tall target: this is the
          control people actually use to get around the building, and it is used
          with a thumb while walking. */}
      {neighbours.length > 0 && (
        <div className="flex flex-none gap-1.5 overflow-x-auto border-t-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-2 py-2">
          {neighbours.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onWalk(n.id)}
              title={n.name}
              className="flex flex-none cursor-pointer items-center gap-1.5 border-2 border-[var(--gg-sketch)] bg-transparent px-2.5 py-2.5 text-left transition-colors hover:border-[var(--gg-pink)] sm:py-1.5"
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
                  transform: `rotate(${arrowAngle(n.bearing) + Math.PI / 2}rad)`,
                  filter: 'brightness(0) saturate(100%) invert(88%) sepia(9%) saturate(600%) hue-rotate(230deg)',
                }}
              />
              <span className="flex flex-col">
                <span className="max-w-[9rem] truncate font-ui text-[12px] font-bold text-white">
                  {n.name}
                </span>
                <span className="font-mono text-[9px] font-bold uppercase tracking-[1px] text-[#9587AE]">
                  {Math.round(n.distance / MAP_PIXELS_PER_METER)} m
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
