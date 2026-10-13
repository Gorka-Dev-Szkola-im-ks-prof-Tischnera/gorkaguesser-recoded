'use client'

import { useRef, useState, useCallback, useEffect } from 'react'
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react'
import { ggArt } from '@/lib/ggAssets'
import { GuessPinDecor } from '@/components/guessPins'
import { useAppStateOptional } from '@/features/app-state/AppStateProvider'
import {
  FLOOR_MAP_IMAGES,
  BUILDING_LABELS,
  BUILDINGS,
  DISABLED_BUILDINGS,
  MAP_PIXELS_PER_METER,
  floorLabel,
  type Floor,
  type Building,
} from '@/lib/constants'
import { readMapView, writeMapView, type PlacedPin } from './mapViewMemory'
import type { RoundResult } from './useGameStore'

interface Props {
  onGuess: (x: number, y: number, floor: Floor, building: Building) => void
  hasGuessed: boolean
  result?: RoundResult | null
  className?: string
  /**
   * Scopes the remembered view (floor, pin, framing) to one round, so closing
   * and reopening the drawer mid-round lands the player exactly where they
   * left off while a new round still starts on a clean plan. Leave it out and
   * the map keeps nothing — which is what the answer maps want.
   */
  persistKey?: string
}

// ── Die-cut map pins ──────────────────────────────────────────────────────────

/**
 * The player's pin — the design's `pin-you` cut-out, dropped into place.
 *
 * `effect` is the equipped guess-pin cosmetic (components/guessPins.tsx). Its
 * decor is a sibling rendered BEFORE the image so it stacks behind: the tip
 * marks the guessed coordinate and nothing may cover it. The decor anchors
 * itself to (width / 2, height) of this box, which is that tip, because the
 * wrapper around this component is translated `-50%, -100%`.
 */
function GuessPin({ drop = false, effect = null }: { drop?: boolean; effect?: string | null }) {
  return (
    <>
      <GuessPinDecor effect={effect} width={36} height={46} drop={drop} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={ggArt('pinYou')}
        alt=""
        aria-hidden
        draggable={false}
        width={36}
        height={46}
        className="relative w-9 max-w-none select-none object-contain"
        style={{
          filter: 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.45))',
          animation: drop ? 'ggpindrop 0.35s ease-out both' : undefined,
        }}
      />
    </>
  )
}

/** The answer pin — `pin-target`, a size up so it reads as the destination. */
function CorrectPin() {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={ggArt('pinTarget')}
      alt=""
      aria-hidden
      draggable={false}
      width={40}
      height={50}
      className="w-10 max-w-none select-none object-contain"
      style={{ filter: 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.45))' }}
    />
  )
}

/** Sonar ring under a freshly dropped pin. */
function PulseRing({ color = 'var(--gg-pink)', delay = 0 }: { color?: string; delay?: number }) {
  return (
    <div className="pointer-events-none absolute" style={{ top: '-8px', left: '-10px', width: '56px', height: '56px' }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          border: `3px solid ${color}`,
          animation: `ggring 1.6s ease-out ${delay}s infinite`,
        }}
      />
    </div>
  )
}

/** Mono label pinned under a map pin — TY / CEL in the design. */
function PinLabel({ tone, children }: { tone: 'you' | 'target'; children: React.ReactNode }) {
  return (
    <span
      className={`inline-block border-2 border-[var(--gg-edge)] px-[7px] py-[2px] font-mono text-[9px] font-bold tracking-[1px] ${
        tone === 'you' ? 'bg-[rgb(11_7_19_/_0.85)] text-white' : 'bg-[var(--gg-lime)] text-[#141118]'
      }`}
    >
      {children}
    </span>
  )
}

const NICE_DISTS_M = [0.25, 0.5, 1, 2, 5, 10]

function ScaleBar({ zoom }: { zoom: number }) {
  const ppm = MAP_PIXELS_PER_METER * zoom
  // Pick the largest nice distance whose bar fits within 120px
  let niceDist = NICE_DISTS_M[0]
  for (const d of NICE_DISTS_M) {
    if (d * ppm <= 120) niceDist = d
  }
  const barWidth = niceDist * ppm
  const label = niceDist < 1 ? `${Math.round(niceDist * 100)} cm` : `${niceDist} m`

  return (
    <div className="pointer-events-none absolute bottom-10 left-2 z-30 flex flex-col items-start gap-1">
      <span className="border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.75)] px-1.5 py-[1px] font-mono text-[9px] font-bold leading-none tracking-[1px] text-white">
        {label}
      </span>
      <div style={{ width: barWidth, height: 3, background: '#fff', border: '1px solid var(--gg-edge)' }} />
    </div>
  )
}

// ── Tab chrome ────────────────────────────────────────────────────────────────

const TAB_BASE =
  'shrink-0 min-h-[32px] cursor-pointer px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] transition-colors'
const TAB_OFF =
  'border-2 border-dashed border-[var(--gg-sketch)] bg-transparent text-[var(--gg-muted)] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]'
const TAB_ON_LIME =
  'border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_3px_0_var(--gg-shadow)] -rotate-[1.5deg]'
const TAB_ON_YELLOW =
  'border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),3px_3px_0_var(--gg-shadow)] -rotate-[1.5deg]'

// ── Main map component ────────────────────────────────────────────────────────

export default function FloorPlanMap({ onGuess, hasGuessed, result, className = '', persistKey }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)

  /* The equipped guess-pin cosmetic. Optional, because this map also renders
     in answer views that sit outside the (app) layout's provider. Every pin
     effect brings its own ground treatment, so the default `PulseRing` stands
     down for an equipped pin rather than stacking a second ring under it. */
  const pinEffect = useAppStateOptional()?.pinEffect ?? null

  // Read once, on mount: the drawer that owns this map unmounts when it is
  // closed, so this is everything the player had set up before that happened.
  const [restored] = useState(() => readMapView(persistKey))

  const [selectedFloor, setSelectedFloor] = useState<Floor>(restored?.floor ?? 1)
  const [selectedBuilding, setSelectedBuilding] = useState<Building>(restored?.building ?? 'WF-1')
  const [guessPin, setGuessPin] = useState<PlacedPin | null>(restored?.pin ?? null)
  const [zoom, setZoom] = useState(restored?.fitted ? restored.zoom : 1)
  const [pan, setPan] = useState(restored?.fitted ? restored.pan : { x: 0, y: 0 })
  const [loadedFloors, setLoadedFloors] = useState<Set<string>>(new Set())
  const [errorFloors, setErrorFloors] = useState<Set<string>>(new Set())

  // Single-pointer drag state
  const dragRef = useRef({ active: false, startX: 0, startY: 0, panX: 0, panY: 0 })
  const movedRef = useRef(false)

  // Whether the plan has been fitted to a container that had a real size.
  const fittedRef = useRef(restored?.fitted ?? false)

  /**
   * A restored view already carries the player's own framing, and the floor
   * image still fires `load` when it comes back from cache. Without this the
   * fit that runs on load would immediately throw that framing away.
   */
  const skipFitRef = useRef(restored?.fitted ?? false)

  // Multi-pointer tracking for pinch-to-zoom
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const lastPinchDistRef = useRef<number | null>(null)

  // Fit image inside container, centered; retries via RAF if container not yet laid out
  const initView = useCallback(() => {
    if (skipFitRef.current) { skipFitRef.current = false; return }
    const c = containerRef.current
    const img = imgRef.current
    if (!c || !img || !img.naturalWidth) return
    if (c.clientWidth <= 0 || c.clientHeight <= 0) {
      requestAnimationFrame(() => {
        const c2 = containerRef.current
        const img2 = imgRef.current
        if (!c2 || !img2 || !img2.naturalWidth) return
        const scale = Math.min(c2.clientWidth / img2.naturalWidth, c2.clientHeight / img2.naturalHeight, 1)
        if (scale <= 0) return
        setPan({ x: (c2.clientWidth - img2.naturalWidth * scale) / 2, y: (c2.clientHeight - img2.naturalHeight * scale) / 2 })
        setZoom(scale)
      })
      return
    }
    const scale = Math.min(c.clientWidth / img.naturalWidth, c.clientHeight / img.naturalHeight, 1)
    if (scale <= 0) return
    fittedRef.current = true
    setPan({ x: (c.clientWidth - img.naturalWidth * scale) / 2, y: (c.clientHeight - img.naturalHeight * scale) / 2 })
    setZoom(scale)
  }, [])

  // ── Pointer handlers ───────────────────────────────────────────────────────

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)

    if (e.isPrimary) {
      // Primary pointer = start of a new gesture; clear any stale multi-touch state
      activePointersRef.current.clear()
      dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y }
      movedRef.current = false
      lastPinchDistRef.current = null
    }

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (activePointersRef.current.size >= 2) {
      // Second finger joined: cancel single-pointer drag and enter pinch mode
      dragRef.current.active = false
      movedRef.current = true
      lastPinchDistRef.current = null
    }
  }, [pan])

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (activePointersRef.current.size >= 2) {
      // Pinch-to-zoom: compute distance between the two active pointers
      const pts = Array.from(activePointersRef.current.values())
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)

      if (lastPinchDistRef.current !== null && dist > 0) {
        const factor = dist / lastPinchDistRef.current
        const midX = (pts[0].x + pts[1].x) / 2
        const midY = (pts[0].y + pts[1].y) / 2
        const container = containerRef.current
        if (container) {
          const rect = container.getBoundingClientRect()
          const lx = midX - rect.left
          const ly = midY - rect.top
          // Functional updates so we always read latest state
          setZoom(prevZoom => {
            const nz = Math.max(0.1, Math.min(5, prevZoom * factor))
            setPan(prevPan => ({
              x: lx - (lx - prevPan.x) * (nz / prevZoom),
              y: ly - (ly - prevPan.y) * (nz / prevZoom),
            }))
            return nz
          })
        }
      }
      lastPinchDistRef.current = dist
      return
    }

    // Single-pointer pan
    if (!dragRef.current.active) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    if (!movedRef.current && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) movedRef.current = true
    if (movedRef.current) {
      setPan({ x: dragRef.current.panX + dx, y: dragRef.current.panY + dy })
    }
  }, [])

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    activePointersRef.current.delete(e.pointerId)
    lastPinchDistRef.current = null

    if (!dragRef.current.active) return
    dragRef.current.active = false
    if (movedRef.current || hasGuessed) return

    // Real tap/click — convert to natural image pixel coordinates
    const container = containerRef.current
    const img = imgRef.current
    if (!container || !img) return

    const rect = container.getBoundingClientRect()
    const clickX = e.clientX - rect.left
    const clickY = e.clientY - rect.top
    const naturalX = (clickX - pan.x) / zoom
    const naturalY = (clickY - pan.y) / zoom

    const nw = img.naturalWidth || 800
    const nh = img.naturalHeight || 600
    if (naturalX < 0 || naturalX > nw || naturalY < 0 || naturalY > nh) return

    // The pin belongs to the sheet it was dropped on, not to whichever sheet
    // is on screen later — that is what keeps it on P1 when the player flicks
    // up to P2 to check something.
    setGuessPin({ x: naturalX, y: naturalY, floor: selectedFloor, building: selectedBuilding, seq: Date.now() })
  }, [hasGuessed, pan, zoom, selectedFloor, selectedBuilding])

  // ── Wheel zoom (zoom toward cursor) ───────────────────────────────────────

  const handleWheel = useCallback((e: WheelEvent) => {
    e.preventDefault()
    const container = containerRef.current
    if (!container) return
    const rect = container.getBoundingClientRect()
    const mouseX = e.clientX - rect.left
    const mouseY = e.clientY - rect.top
    const factor = e.deltaY > 0 ? 0.85 : 1.18
    const newZoom = Math.max(0.1, Math.min(5, zoom * factor))
    const newPanX = mouseX - (mouseX - pan.x) * (newZoom / zoom)
    const newPanY = mouseY - (mouseY - pan.y) * (newZoom / zoom)
    setZoom(newZoom)
    setPan({ x: newPanX, y: newPanY })
  }, [zoom, pan])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [handleWheel])

  /**
   * Fit the plan once the container actually has a size.
   *
   * `initView` retries once on the next frame, which covers a container that is
   * merely mid-layout. It does not cover one that is `display: none` — that
   * measures 0x0 for as long as it stays hidden, both attempts fail, and the map
   * is still blank when it is finally revealed. The daily puzzle keeps the map
   * behind a tab for exactly that reason, and this is what makes revealing it
   * work.
   *
   * Deliberately only fires while the view is unfitted: re-fitting on every
   * resize would throw away a pan and zoom the player had set, which is the last
   * thing you want when the phone rotates mid-guess.
   */
  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      if (fittedRef.current) return
      const img = imgRef.current
      if (!img?.naturalWidth || el.clientWidth <= 0 || el.clientHeight <= 0) return
      fittedRef.current = true
      initView()
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [initView])

  // ── Space bar submits guess ────────────────────────────────────────────────

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key !== ' ') return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (!guessPin || hasGuessed) return
      const tag = (document.activeElement as HTMLElement)?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return
      e.preventDefault()
      onGuess(guessPin.x, guessPin.y, guessPin.floor, guessPin.building)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [guessPin, hasGuessed, onGuess])

  // ── Zoom buttons ───────────────────────────────────────────────────────────

  function zoomAt(factor: number) {
    const container = containerRef.current
    if (!container) return
    const rect = container.getBoundingClientRect()
    const cx = rect.width / 2
    const cy = rect.height / 2
    const newZoom = Math.max(0.1, Math.min(5, zoom * factor))
    setPan(p => ({
      x: cx - (cx - p.x) * (newZoom / zoom),
      y: cy - (cy - p.y) * (newZoom / zoom),
    }))
    setZoom(newZoom)
  }

  function resetView() { skipFitRef.current = false; initView() }

  // ── Pin screen coords (natural px → screen px relative to container) ───────

  function pinToScreen(nx: number, ny: number) {
    return { x: nx * zoom + pan.x, y: ny * zoom + pan.y }
  }

  // ── Current floor data ─────────────────────────────────────────────────────

  const floorImages = FLOOR_MAP_IMAGES[selectedBuilding]
  const availableFloorNums = (Object.keys(floorImages).map(Number) as Floor[])
    .filter(f => floorImages[f] !== undefined)
  const imgSrc = floorImages[selectedFloor]
  const floorKey = `${selectedBuilding}-${selectedFloor}`
  const currentFloorError = errorFloors.has(floorKey)

  useEffect(() => {
    if (loadedFloors.has(floorKey)) initView()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floorKey])

  useEffect(() => {
    if (!result) return
    setSelectedBuilding((result.correctBuilding ?? 'WF-1') as Building)
    setSelectedFloor(result.correctFloor as Floor)
  }, [result])

  /**
   * Park the view so the next mount can pick it up. Answer maps are skipped on
   * purpose: they jump to the correct floor by themselves, and remembering
   * that would hand the next round its own answer.
   */
  useEffect(() => {
    if (!persistKey || result) return
    writeMapView(persistKey, {
      building: selectedBuilding,
      floor: selectedFloor,
      pin: guessPin,
      zoom,
      pan,
      fitted: fittedRef.current,
    })
  }, [persistKey, result, selectedBuilding, selectedFloor, guessPin, zoom, pan])

  const guessPinScreen = guessPin ? pinToScreen(guessPin.x, guessPin.y) : null
  const correctPinScreen = result && result.correctFloor === selectedFloor && (result.correctBuilding ?? 'WF-1') === selectedBuilding
    ? pinToScreen(result.correctX, result.correctY)
    : null

  // In results mode, show the guess pin from result data (not from interactive click)
  const resultGuessPinScreen = result && result.guessedFloor === selectedFloor && (result.guessedBuilding ?? 'WF-1') === selectedBuilding
    ? pinToScreen(result.guessedX, result.guessedY)
    : null

  const pinOnThisSheet = !!guessPin && guessPin.floor === selectedFloor && guessPin.building === selectedBuilding
  const showGuessPin = !result && pinOnThisSheet

  return (
    <div className={`flex select-none flex-col overflow-hidden border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] ${className}`}>
      {/* Floor / building tabs — scrollable so nothing overflows on a phone */}
      <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-2.5">
        {BUILDINGS.map((b) => {
          if (DISABLED_BUILDINGS.includes(b)) return null
          return (
            <button key={b} onClick={() => { setSelectedBuilding(b); setSelectedFloor(1) }}
              aria-pressed={selectedBuilding === b}
              className={`${TAB_BASE} ${selectedBuilding === b ? TAB_ON_YELLOW : TAB_OFF}`}>
              {BUILDING_LABELS[b]}
            </button>
          )
        })}
        <span aria-hidden className="mx-0.5 h-4 w-[2px] shrink-0 bg-[var(--gg-rule)]" />
        {availableFloorNums.map((floor) => {
          const fkey = `${selectedBuilding}-${floor}`
          const hasError = errorFloors.has(fkey)
          const isActive = selectedFloor === floor
          return (
            <button key={floor}
              onClick={() => setSelectedFloor(floor)}
              aria-pressed={isActive}
              className={`${TAB_BASE} ${isActive ? TAB_ON_LIME : TAB_OFF} ${hasError && !isActive ? 'opacity-50' : ''}`}
              title={hasError ? 'Mapa niedostępna' : undefined}
            >
              {floorLabel(selectedBuilding, floor)}
              {hasError && <span className="ml-0.5 text-[9px] text-[var(--gg-pink)]">!</span>}
            </button>
          )
        })}
      </div>

      {/* Map body */}
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {/* Map canvas — flex-1 so it fills available height */}
        <div
          ref={containerRef}
          className="gg-graph relative overflow-hidden"
          style={{
            flex: 1,
            minHeight: 200,
            cursor: hasGuessed ? 'default' : 'crosshair',
            touchAction: 'none',
            boxShadow: 'inset 0 0 30px rgb(0 0 0 / 0.25)',
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={(e) => {
            activePointersRef.current.delete(e.pointerId)
            lastPinchDistRef.current = null
            if (activePointersRef.current.size === 0) dragRef.current.active = false
          }}
        >
          {/* Floor image */}
          {imgSrc && !currentFloorError && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              ref={imgRef}
              key={floorKey}
              src={imgSrc}
              alt={`${BUILDING_LABELS[selectedBuilding]} ${floorLabel(selectedBuilding, selectedFloor)}`}
              draggable={false}
              className="absolute top-0 left-0 pointer-events-none"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: '0 0',
                imageRendering: 'crisp-edges',
                maxWidth: 'none',
                transition: 'none',
              }}
              onLoad={() => { setLoadedFloors(s => new Set([...s, floorKey])); initView() }}
              onError={() => setErrorFloors(s => new Set([...s, floorKey]))}
            />
          )}

          {/* Result tape — which floor this answer map is showing */}
          {result && (
            <span className="pointer-events-none absolute left-3 top-3 z-30 -rotate-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-cyan)] px-2.5 py-[3px] font-mono text-[9px] font-bold tracking-[2px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
              Mapa wyniku · {floorLabel(selectedBuilding, selectedFloor)}
            </span>
          )}

          {/* Missing map placeholder */}
          {currentFloorError && (
            <div className="pointer-events-none absolute inset-0 flex select-none flex-col items-center justify-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ggArt('blobGhost')}
                alt=""
                aria-hidden
                draggable={false}
                width={62}
                height={62}
                className="w-[62px] select-none object-contain opacity-70"
              />
              <p className="m-0 font-hand text-[20px] text-[var(--gg-muted)]">Mapa niedostępna</p>
              <span className="gg-meta">Będzie w następnej aktualizacji</span>
            </div>
          )}

          {/* Interactive guess pin (playing mode) */}
          {showGuessPin && guessPinScreen && guessPin && (
            <div
              className="absolute pointer-events-none"
              style={{ left: guessPinScreen.x, top: guessPinScreen.y, transform: 'translate(-50%, -100%)', zIndex: 20 }}
            >
              {!pinEffect && <PulseRing />}
              <GuessPin key={guessPin.seq} drop effect={pinEffect} />
            </div>
          )}

          {/* Result guess pin (from result data, not interactive).
              The wrapper is translated so its BOTTOM edge lands on the
              coordinate — i.e. the pin tip marks the exact spot. The caption
              therefore has to hang out of the box (`top-full`); putting it in
              the flow would push the tip up by the label's height and the pin
              would no longer line up with the dashed distance line below. */}
          {resultGuessPinScreen && (
            <div
              className="absolute pointer-events-none"
              style={{ left: resultGuessPinScreen.x, top: resultGuessPinScreen.y, transform: 'translate(-50%, -100%)', zIndex: 20 }}
            >
              {/* A badly missed guess wobbles once. One shot, not a loop: this
                  is a reaction, not a state. */}
              <span style={{ display: 'block', animation: result && result.score < 100 ? 'ggshake 0.4s ease-out' : undefined }}>
                <GuessPin effect={pinEffect} />
              </span>
              <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap">
                <PinLabel tone="you">Ty</PinLabel>
              </span>
            </div>
          )}

          {/* Correct answer pin */}
          {correctPinScreen && (
            <div
              className="absolute pointer-events-none"
              style={{ left: correctPinScreen.x, top: correctPinScreen.y, transform: 'translate(-50%, -100%)', zIndex: 21 }}
            >
              {/* A great round gets a lime sonar on the answer, so the map
                  itself reacts instead of only the score card. */}
              {result && result.score >= 400 && (
                <>
                  <PulseRing color="var(--gg-lime)" />
                  <PulseRing color="var(--gg-yellow)" delay={0.55} />
                </>
              )}
              <CorrectPin />
              <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap">
                <PinLabel tone="target">Cel</PinLabel>
              </span>
            </div>
          )}

          {/* Dashed distance line */}
          {result && resultGuessPinScreen && correctPinScreen && result.correctFloor === selectedFloor && result.guessedFloor === selectedFloor && (
            <svg className="absolute inset-0 pointer-events-none" width="100%" height="100%" style={{ zIndex: 15 }}>
              <line
                x1={resultGuessPinScreen.x} y1={resultGuessPinScreen.y}
                x2={correctPinScreen.x} y2={correctPinScreen.y}
                stroke="#FF3D9A" strokeWidth="3" strokeDasharray="9,7"
              />
            </svg>
          )}

          {/* Scale bar */}
          <ScaleBar zoom={zoom} />

          {/* Drop-a-pin hint */}
          {!hasGuessed && !guessPin && !currentFloorError && (
            <span className="pointer-events-none absolute bottom-2 left-2 z-30 border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.78)] px-2 py-[3px] font-mono text-[9px] font-bold tracking-[1px] text-white">
              Kliknij, aby postawić pinezkę
            </span>
          )}

          {/* The pin stays on its own sheet, so say where it went — otherwise a
              player browsing another floor just sees it vanish. */}
          {!result && !hasGuessed && guessPin && !pinOnThisSheet && (
            <span className="pointer-events-none absolute bottom-2 left-2 z-30 border-2 border-[var(--gg-edge)] bg-[rgb(11_7_19_/_0.78)] px-2 py-[3px] font-mono text-[9px] font-bold tracking-[1px] text-[var(--gg-yellow)]">
              Twoja pinezka: {guessPin.building !== selectedBuilding ? `${BUILDING_LABELS[guessPin.building]} · ` : ''}
              {floorLabel(guessPin.building, guessPin.floor)}
            </span>
          )}

          {/* Zoom controls — larger tap targets on mobile */}
          <div className="pointer-events-auto absolute bottom-2 right-2 z-30 flex flex-col gap-1.5">
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); zoomAt(1.3) }}
              aria-label="Przybliż"
              className="flex h-9 w-9 items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-deep)] text-white shadow-[2px_2px_0_rgb(0_0_0_/_0.45)] transition-colors hover:text-[var(--gg-pink)] sm:h-7 sm:w-7">
              <ZoomIn className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </button>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); zoomAt(0.77) }}
              aria-label="Oddal"
              className="flex h-9 w-9 items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-deep)] text-white shadow-[2px_2px_0_rgb(0_0_0_/_0.45)] transition-colors hover:text-[var(--gg-pink)] sm:h-7 sm:w-7">
              <ZoomOut className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </button>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); resetView() }}
              aria-label="Dopasuj widok"
              className="flex h-9 w-9 items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-deep)] text-white shadow-[2px_2px_0_rgb(0_0_0_/_0.45)] transition-colors hover:text-[var(--gg-pink)] sm:h-7 sm:w-7">
              <Maximize2 className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
            </button>
          </div>
        </div>

        {/* Confirm button */}
        {!hasGuessed && (
          <div className="shrink-0 border-t-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3">
            <button
              disabled={!guessPin}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => guessPin && onGuess(guessPin.x, guessPin.y, guessPin.floor, guessPin.building)}
              className="gg-submit py-3 text-base"
            >
              {guessPin ? 'Zgadnij' : 'Kliknij na mapie'}
            </button>
            <p className="mt-2 mb-0 text-center font-mono text-[9px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
              Spacja — zatwierdź pinezkę
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
