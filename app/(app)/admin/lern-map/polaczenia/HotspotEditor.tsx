'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronUp, DoorOpen, X } from 'lucide-react'
import { toast } from 'sonner'
import PanoramaViewer, { type PanoramaInstance } from '@/features/game/PanoramaViewer'
import { floorLabel, type Building, type Floor } from '@/lib/constants'
import {
  LINK_DEFAULT_PITCH,
  LINK_KIND_LABELS,
  type LinkArrowDTO,
  type LinkKind,
  type LinkPanoramaDTO,
} from '@/lib/panoramaLinkTypes'
import { savePositions } from './linksApi'

/**
 * The arrow editor: one panorama in a small viewer, each of its links drawn
 * as a draggable arrow with its label under it. Drag an arrow onto the
 * doorway or the corridor it leads along, then save. Arrow keys nudge the
 * focused arrow (Shift for bigger steps). "Auto" puts it back on the computed
 * spot (plan bearing plus the panorama's northYaw).
 *
 * The arrows are HTML over the sphere, placed with photo-sphere-viewer's own
 * projection and moved only by the pointer or the keys: nothing here
 * animates, so there is nothing for reduced motion to stop.
 *
 * `position: fixed` and full screen on a phone, a framed box from md. No
 * transform anywhere on its ancestors or on the box itself.
 */

interface Spot {
  yaw: number
  pitch: number
}

interface DataHelper {
  sphericalCoordsToViewerCoords: (p: Spot) => { x: number; y: number }
  viewerCoordsToSphericalCoords: (p: { x: number; y: number }) => Spot
  isPointVisible: (p: Spot) => boolean
}

function helperOf(viewer: PanoramaInstance | null): DataHelper | null {
  const dh = (viewer as unknown as { dataHelper?: DataHelper } | null)?.dataHelper
  return dh ?? null
}

const NUDGE = (1 * Math.PI) / 180
/** The camera's pitch when the editor opens: the floor arrows then sit inside the view, not on its bottom edge. */
const START_PITCH = -0.3
const TWO_PI = Math.PI * 2
const norm = (r: number) => ((r % TWO_PI) + TWO_PI) % TWO_PI
const clampPitch = (p: number) => Math.max(-Math.PI / 2, Math.min(Math.PI / 2, p))

const BTN =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 border-2 border-[var(--gg-edge)] px-3 font-mono text-[11px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] disabled:cursor-not-allowed disabled:opacity-50'

function KindGlyph({ kind }: { kind: LinkKind }) {
  if (kind === 'stairs_up') return <ArrowUp className="h-5 w-5" aria-hidden />
  if (kind === 'stairs_down') return <ArrowDown className="h-5 w-5" aria-hidden />
  if (kind === 'door') return <DoorOpen className="h-5 w-5" aria-hidden />
  return <ChevronUp className="h-6 w-6" strokeWidth={3} aria-hidden />
}

/** Where an arrow is drawn while editing. A null in the draft means "back to auto". */
type Draft = Map<number, Spot | null>

/**
 * The spot an arrow is drawn at: the draft, else the stored or computed one.
 * "Auto" on a hand-placed arrow needs the computed spot, which the DTO does
 * not carry for it, so it is worked out from `northYaw` and the bearing.
 */
function spotOf(a: LinkArrowDTO, draft: Draft, northYaw: number | null): Spot | null {
  if (draft.has(a.linkId)) {
    const d = draft.get(a.linkId)
    if (d) return d
    if (!a.manual) return a.yaw !== null ? { yaw: a.yaw, pitch: a.pitch ?? LINK_DEFAULT_PITCH } : null
    return northYaw === null ? null : { yaw: norm(northYaw + a.bearing), pitch: LINK_DEFAULT_PITCH }
  }
  return a.yaw !== null ? { yaw: a.yaw, pitch: a.pitch ?? LINK_DEFAULT_PITCH } : null
}

export default function HotspotEditor({
  panorama,
  arrows,
  onClose,
  onSaved,
}: {
  panorama: LinkPanoramaDTO
  arrows: LinkArrowDTO[]
  onClose: () => void
  onSaved: () => void
}) {
  const [viewer, setViewer] = useState<PanoramaInstance | null>(null)
  // Read once: PanoramaViewer rebuilds itself when `initialYaw` changes, and
  // a save changes the first arrow's yaw, which reloaded the whole sphere and
  // turned the camera away from where the admin was working.
  const [startYaw] = useState(() => arrows[0]?.yaw ?? undefined)
  /** Ready: look down a little, where the floor arrows are (they sit at about -0.45). */
  const onViewerReady = useCallback((v: PanoramaInstance) => {
    try {
      v.rotate({ yaw: v.getPosition().yaw, pitch: START_PITCH })
    } catch { /* not ready after all */ }
    setViewer(v)
  }, [])
  const [draft, setDraft] = useState<Draft>(() => new Map())
  const [active, setActive] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [keysOnArrow, setKeysOnArrow] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)

  // Read by the Esc listener, which is set up once.
  const changedRef = useRef(false)
  useEffect(() => { changedRef.current = draft.size > 0 }, [draft])

  // Esc closes (asking first when arrows moved); focus starts on the close
  // button so the keys are not stolen by the sphere.
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (changedRef.current && !window.confirm('Zamknąć bez zapisywania strzałek?')) return
      onClose()
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  const setSpot = useCallback((linkId: number, spot: Spot | null) => {
    setDraft((d) => {
      const next = new Map(d)
      next.set(linkId, spot ? { yaw: norm(spot.yaw), pitch: clampPitch(spot.pitch) } : null)
      return next
    })
  }, [])

  const changed = draft.size > 0
  const floorName = floorLabel(panorama.building as Building, panorama.floor as Floor)

  /** Drop an unplaced arrow in the middle of the current view, on the floor. */
  function placeHere(linkId: number) {
    let yaw = 0
    try {
      yaw = viewer?.getPosition().yaw ?? 0
    } catch { /* not ready */ }
    setSpot(linkId, { yaw, pitch: LINK_DEFAULT_PITCH })
    setActive(linkId)
  }

  /** Turn the camera to look at an arrow. Instant: this is a jump, not a flourish. */
  function lookAt(spot: Spot) {
    try {
      viewer?.rotate({ yaw: spot.yaw, pitch: Math.max(-0.6, Math.min(0.3, spot.pitch + 0.25)) })
    } catch { /* torn down */ }
  }

  async function save() {
    const items = [...draft.entries()].map(([linkId, spot]) => ({
      linkId,
      yaw: spot ? spot.yaw : null,
      pitch: spot ? spot.pitch : null,
    }))
    if (items.length === 0) return
    setSaving(true)
    try {
      await savePositions(panorama.id, items)
      toast.success('Zapisano strzałki')
      setDraft(new Map())
      onSaved()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Nie udało się zapisać')
    } finally {
      setSaving(false)
    }
  }

  function close() {
    if (changed && !window.confirm('Zamknąć bez zapisywania strzałek?')) return
    onClose()
  }

  return (
    <div className="gg-pl-editor" role="dialog" aria-modal="true" aria-label={`Strzałki: ${panorama.name}`}>
      <div className="gg-pl-editor-box">
        <div className="flex flex-none items-start gap-2 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:pt-2">
          <div className="min-w-0 flex-1">
            <p className="m-0 truncate font-display text-[16px] uppercase tracking-[1px] text-white">
              Strzałki · {panorama.name}
            </p>
            <p className="m-0 mt-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#C2B2D8]">
              {floorName} · {panorama.northYaw === null ? 'bez kierunku: ustaw strzałki ręcznie' : 'przeciągnij strzałkę na przejście'}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            aria-label="Zamknij edytor strzałek"
            className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center border-2 border-[var(--gg-sketch)] bg-transparent text-[#C2B2D8] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative min-h-[240px] flex-1">
          {/* The 2048 copy: placing an arrow needs to see the door, not
              every brick, and the 12k original took seconds to load here. */}
          <PanoramaViewer
            panoramaPath={`/api/admin/panoramas/${panorama.id}/image`}
            initialYaw={startYaw}
            onReady={onViewerReady}
            keysEnabled={!keysOnArrow}
            className="h-full w-full"
          />
          {viewer && (
            <ArrowLayer
              viewer={viewer}
              arrows={arrows}
              draft={draft}
              northYaw={panorama.northYaw}
              active={active}
              onActive={setActive}
              onMove={setSpot}
              onKeysOnArrow={setKeysOnArrow}
            />
          )}
        </div>

        <div className="flex max-h-[38vh] flex-none flex-col gap-2 overflow-y-auto border-t-[3px] border-[var(--gg-edge)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {arrows.length === 0 && (
            <p className="m-0 font-ui text-[13px] text-[var(--gg-muted)]">
              Ta panorama nie ma jeszcze połączeń. Dodaj je na planie, potem ustaw tu strzałki.
            </p>
          )}
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {arrows.map((a) => {
              const spot = spotOf(a, draft, panorama.northYaw)
              const edited = draft.has(a.linkId)
              const manual = edited ? draft.get(a.linkId) !== null : a.manual
              return (
                <li
                  key={a.linkId}
                  className={`flex flex-wrap items-center gap-2 border-2 px-2 py-1.5 ${active === a.linkId ? 'border-[var(--gg-pink)]' : 'border-[var(--gg-rule)]'}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">{a.label}</span>
                    <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.5px] text-[var(--gg-meta)]">
                      {LINK_KIND_LABELS[a.kind]} · {a.toName} · {!spot ? 'nieustawiona' : manual ? 'ręcznie' : 'auto'}
                      {edited ? ' · zmieniona' : ''}
                    </span>
                  </span>
                  {spot ? (
                    <button type="button" className={`${BTN} bg-[var(--gg-card)] text-[var(--gg-ink)]`} onClick={() => { setActive(a.linkId); lookAt(spot) }}>
                      Pokaż
                    </button>
                  ) : (
                    <button type="button" className={`${BTN} bg-[var(--gg-yellow)] text-[#141118]`} onClick={() => placeHere(a.linkId)}>
                      Wstaw tutaj
                    </button>
                  )}
                  {manual && (
                    <button
                      type="button"
                      className={`${BTN} bg-[var(--gg-card)] text-[var(--gg-ink)]`}
                      title="Wróć do pozycji z planu"
                      onClick={() => setSpot(a.linkId, null)}
                    >
                      Auto
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!changed || saving} onClick={() => void save()} className={`${BTN} bg-[var(--gg-lime)] text-[#141118]`}>
              {saving ? 'Zapisuję…' : 'Zapisz strzałki'}
            </button>
            <button type="button" disabled={!changed || saving} onClick={() => setDraft(new Map())} className={`${BTN} bg-[var(--gg-card)] text-[var(--gg-ink)]`}>
              Cofnij zmiany
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * The arrows over the sphere. Re-renders on camera moves only itself, not
 * the viewer: the sphere is a sibling.
 */
function ArrowLayer({
  viewer,
  arrows,
  draft,
  northYaw,
  active,
  onActive,
  onMove,
  onKeysOnArrow,
}: {
  viewer: PanoramaInstance
  arrows: LinkArrowDTO[]
  draft: Draft
  northYaw: number | null
  active: number | null
  onActive: (id: number) => void
  onMove: (linkId: number, spot: Spot) => void
  onKeysOnArrow: (on: boolean) => void
}) {
  const layerRef = useRef<HTMLDivElement>(null)
  const [, setFrame] = useState(0)
  const drag = useRef<{ linkId: number; pointerId: number; offX: number; offY: number } | null>(null)
  const [dragging, setDragging] = useState<number | null>(null)

  useEffect(() => {
    let raf = 0
    const bump = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        setFrame((f) => f + 1)
      })
    }
    viewer.addEventListener('position-updated', bump)
    viewer.addEventListener('zoom-updated', bump)
    viewer.addEventListener('size-updated', bump)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      viewer.removeEventListener('position-updated', bump)
      viewer.removeEventListener('zoom-updated', bump)
      viewer.removeEventListener('size-updated', bump)
    }
  }, [viewer])

  const dh = helperOf(viewer)
  const placed = useMemo(
    () => arrows.map((a) => ({ a, spot: spotOf(a, draft, northYaw) })).filter((x): x is { a: LinkArrowDTO; spot: Spot } => x.spot !== null),
    [arrows, draft, northYaw],
  )
  if (!dh) return null

  function local(e: { clientX: number; clientY: number }) {
    const r = layerRef.current?.getBoundingClientRect()
    return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) }
  }

  /** Keep a dragged spot inside the view: one let go past the edge vanished until the camera turned to it. */
  function inside(pt: { x: number; y: number }) {
    const r = layerRef.current?.getBoundingClientRect()
    const w = r?.width ?? 0
    const h = r?.height ?? 0
    return { x: Math.max(2, Math.min(w - 2, pt.x)), y: Math.max(2, Math.min(h - 2, pt.y)) }
  }

  return (
    <div ref={layerRef} className="gg-pl-arrows">
      {placed.map(({ a, spot }) => {
        let visible = false
        let pt = { x: 0, y: 0 }
        try {
          visible = dh.isPointVisible(spot)
          pt = dh.sphericalCoordsToViewerCoords(spot)
        } catch { /* torn down */ }
        if (!visible && dragging !== a.linkId) return null
        const manual = draft.has(a.linkId) ? draft.get(a.linkId) !== null : a.manual
        return (
          <button
            key={a.linkId}
            type="button"
            className="gg-pl-arrow"
            data-manual={manual || undefined}
            data-active={active === a.linkId || undefined}
            data-dragging={dragging === a.linkId || undefined}
            // The glyph's centre is the spot; the label hangs under it.
            style={{ transform: `translate(calc(${pt.x}px - 50%), ${pt.y - 22}px)` }}
            aria-label={`Strzałka: ${a.label}. Strzałki na klawiaturze przesuwają.`}
            onFocus={() => { onActive(a.linkId); onKeysOnArrow(true) }}
            onBlur={() => onKeysOnArrow(false)}
            onPointerDown={(e) => {
              e.preventDefault()
              e.stopPropagation()
              const l = local(e)
              drag.current = { linkId: a.linkId, pointerId: e.pointerId, offX: pt.x - l.x, offY: pt.y - l.y }
              try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* fine */ }
              onActive(a.linkId)
              setDragging(a.linkId)
            }}
            onPointerMove={(e) => {
              const d = drag.current
              if (!d || d.pointerId !== e.pointerId) return
              const l = local(e)
              try {
                onMove(d.linkId, dh.viewerCoordsToSphericalCoords(inside({ x: l.x + d.offX, y: l.y + d.offY })))
              } catch { /* off the sphere */ }
            }}
            onPointerUp={(e) => {
              if (drag.current?.pointerId !== e.pointerId) return
              drag.current = null
              setDragging(null)
              try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* never taken */ }
            }}
            onPointerCancel={() => {
              drag.current = null
              setDragging(null)
            }}
            onKeyDown={(e) => {
              const step = NUDGE * (e.shiftKey ? 5 : 1)
              const moves: Record<string, [number, number]> = {
                ArrowLeft: [-step, 0],
                ArrowRight: [step, 0],
                ArrowUp: [0, step],
                ArrowDown: [0, -step],
              }
              const m = moves[e.key]
              if (!m) return
              e.preventDefault()
              onMove(a.linkId, { yaw: spot.yaw + m[0], pitch: spot.pitch + m[1] })
            }}
          >
            <span className="gg-pl-arrow-glyph">
              <KindGlyph kind={a.kind} />
            </span>
            <span className="gg-pl-arrow-label">{a.label}</span>
          </button>
        )
      })}
    </div>
  )
}
