'use client'

import { useRef, useState, useCallback, useEffect } from 'react'
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react'
import { FLOOR_MAP_IMAGES, BUILDING_LABELS, floorLabel, type Floor, type Building } from '@/lib/constants'
import type { RoundResult } from './useGameStore'

interface Props {
  onGuess: (x: number, y: number, floor: Floor, building: Building) => void
  hasGuessed: boolean
  result?: RoundResult | null
  className?: string
}

// ── Animated SVG pin components ───────────────────────────────────────────────

function GuessPinSVG() {
  return (
    <svg width="28" height="38" viewBox="0 0 28 38" fill="none"
      style={{ filter: 'drop-shadow(0 2px 5px rgba(0,0,0,0.6))' }}
    >
      <style>{`
        @keyframes pinBounce {
          0%   { transform: translateY(-10px) scale(1.2); opacity:0.8 }
          60%  { transform: translateY(2px)   scale(0.95); opacity:1 }
          100% { transform: translateY(0)     scale(1);    opacity:1 }
        }
        .pin-anim { animation: pinBounce 0.35s ease-out both }
      `}</style>
      <g className="pin-anim">
        <path d="M14 0C6.268 0 0 6.268 0 14c0 9.625 12.6 22.75 13.15 23.325a1.2 1.2 0 001.7 0C15.4 36.75 28 23.625 28 14 28 6.268 21.732 0 14 0z" fill="#e11d48" />
        <circle cx="14" cy="14" r="5" fill="white" opacity="0.9" />
      </g>
    </svg>
  )
}

function CorrectPinSVG() {
  return (
    <svg width="28" height="38" viewBox="0 0 28 38" fill="none"
      style={{ filter: 'drop-shadow(0 2px 6px rgba(99,102,241,0.6))' }}
    >
      <path d="M14 0C6.268 0 0 6.268 0 14c0 9.625 12.6 22.75 13.15 23.325a1.2 1.2 0 001.7 0C15.4 36.75 28 23.625 28 14 28 6.268 21.732 0 14 0z" fill="#6366f1" />
      <path d="M9 14l3.5 3.5L19 10" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function PulsingRing() {
  return (
    <div className="absolute pointer-events-none" style={{ top: '-6px', left: '-6px', width: '40px', height: '40px' }}>
      <div style={{
        position: 'absolute', inset: 0, borderRadius: '50%',
        border: '2px solid #e11d48',
        animation: 'pinPulse 1.6s ease-out infinite',
      }} />
      <style>{`
        @keyframes pinPulse { 0% { transform:scale(0.8); opacity:0.8 } 100% { transform:scale(2.2); opacity:0 } }
      `}</style>
    </div>
  )
}

// 25 original-image pixels = 1 real-world metre
const PIXELS_PER_METER = 25
const NICE_DISTS_M = [0.25, 0.5, 1, 2, 5, 10]

function ScaleBar({ zoom }: { zoom: number }) {
  const ppm = PIXELS_PER_METER * zoom
  // Pick the largest nice distance whose bar fits within 120px
  let niceDist = NICE_DISTS_M[0]
  for (const d of NICE_DISTS_M) {
    if (d * ppm <= 120) niceDist = d
  }
  const barWidth = niceDist * ppm
  const label = niceDist < 1 ? `${Math.round(niceDist * 100)} cm` : `${niceDist} m`

  return (
    <div className="absolute bottom-2 left-2 z-30 pointer-events-none flex flex-col items-start gap-0.5"
      style={{ filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.8))' }}>
      <span className="text-[9px] font-bold text-white/70 leading-none">{label}</span>
      <div style={{ width: barWidth, height: 3, background: 'white', opacity: 0.7, borderRadius: 2 }} />
    </div>
  )
}

// ── Temporarily disabled buildings (remove from this array when ready) ──────
const DISABLED_BUILDINGS: Building[] = ['WF-2']

// ── Main map component ────────────────────────────────────────────────────────

export default function FloorPlanMap({ onGuess, hasGuessed, result, className = '' }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)

  const [selectedFloor, setSelectedFloor] = useState<Floor>(1)
  const [selectedBuilding, setSelectedBuilding] = useState<Building>('WF-1')
  const [guessPin, setGuessPin] = useState<{ x: number; y: number; seq: number } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [loadedFloors, setLoadedFloors] = useState<Set<string>>(new Set())
  const [errorFloors, setErrorFloors] = useState<Set<string>>(new Set())

  // Single-pointer drag state
  const dragRef = useRef({ active: false, startX: 0, startY: 0, panX: 0, panY: 0 })
  const movedRef = useRef(false)

  // Multi-pointer tracking for pinch-to-zoom
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const lastPinchDistRef = useRef<number | null>(null)

  // Fit image inside container, centered; retries via RAF if container not yet laid out
  const initView = useCallback(() => {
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

    setGuessPin({ x: naturalX, y: naturalY, seq: Date.now() })
  }, [hasGuessed, pan, zoom])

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

  // ── Space bar submits guess ────────────────────────────────────────────────

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key !== ' ') return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (!guessPin || hasGuessed) return
      const tag = (document.activeElement as HTMLElement)?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return
      e.preventDefault()
      onGuess(guessPin.x, guessPin.y, selectedFloor, selectedBuilding)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [guessPin, hasGuessed, onGuess, selectedFloor, selectedBuilding])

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

  function resetView() { initView() }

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

  const guessPinScreen = guessPin ? pinToScreen(guessPin.x, guessPin.y) : null
  const correctPinScreen = result && result.correctFloor === selectedFloor && (result.correctBuilding ?? 'WF-1') === selectedBuilding
    ? pinToScreen(result.correctX, result.correctY)
    : null

  // In results mode, show the guess pin from result data (not from interactive click)
  const resultGuessPinScreen = result && result.guessedFloor === selectedFloor && (result.guessedBuilding ?? 'WF-1') === selectedBuilding
    ? pinToScreen(result.guessedX, result.guessedY)
    : null

  const showGuessPin = !result && guessPin

  return (
    <div className={`flex flex-col bg-slate-900 rounded-xl overflow-hidden border-2 border-[var(--gg-edge)] select-none ${className}`}>

      {/* Header row — scrollable on mobile so floor/building tabs don't overflow */}
      <div className="flex items-center gap-1 px-2 py-1.5 border-b border-slate-700/60 bg-slate-800/60 shrink-0 overflow-x-auto">
        {(['WF-1', 'WF-2'] as Building[]).map((b) => {
          if (DISABLED_BUILDINGS.includes(b)) return null
          return (
            <button key={b} onClick={() => { setSelectedBuilding(b); setSelectedFloor(1) }}
              className={`px-2.5 py-1.5 rounded-md text-xs font-bold transition-colors shrink-0 min-h-[32px] ${selectedBuilding === b ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700'}`}>
              {BUILDING_LABELS[b]}
            </button>
          )
        })}
        <div className="w-px h-4 bg-slate-600 mx-1 shrink-0" />
        {availableFloorNums.map((floor) => {
          const fkey = `${selectedBuilding}-${floor}`
          const hasError = errorFloors.has(fkey)
          const isActive = selectedFloor === floor
          return (
            <button key={floor}
              onClick={() => setSelectedFloor(floor)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors relative shrink-0 min-h-[32px] ${isActive ? 'bg-slate-600 text-white' : hasError ? 'text-slate-600 hover:text-slate-400 hover:bg-slate-700/50' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700'}`}
              title={hasError ? 'Mapa niedostępna' : undefined}
            >
              {floorLabel(selectedBuilding, floor)}
              {hasError && <span className="ml-0.5 text-[9px] text-rose-500">!</span>}
            </button>
          )
        })}
      </div>

      {/* Map body */}
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {/* Map canvas — flex-1 so it fills available height */}
        <div
          ref={containerRef}
          className="relative overflow-hidden"
          style={{ flex: 1, minHeight: 200, cursor: hasGuessed ? 'default' : 'crosshair', touchAction: 'none' }}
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

          {/* Missing map placeholder */}
          {currentFloorError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-500 select-none pointer-events-none">
              <svg className="h-8 w-8 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
              </svg>
              <p className="text-xs font-medium">Mapa niedostępna</p>
              <p className="text-[10px] text-slate-600">Będzie w następnej aktualizacji</p>
            </div>
          )}

          {/* Interactive guess pin (playing mode) */}
          {showGuessPin && guessPinScreen && (
            <div
              className="absolute pointer-events-none"
              style={{ left: guessPinScreen.x, top: guessPinScreen.y, transform: 'translate(-50%, -100%)', zIndex: 20 }}
            >
              <PulsingRing />
              <GuessPinSVG key={guessPin!.seq} />
            </div>
          )}

          {/* Result guess pin (from result data, not interactive) */}
          {resultGuessPinScreen && (
            <div
              className="absolute pointer-events-none"
              style={{ left: resultGuessPinScreen.x, top: resultGuessPinScreen.y, transform: 'translate(-50%, -100%)', zIndex: 20 }}
            >
              <GuessPinSVG />
            </div>
          )}

          {/* Correct answer pin */}
          {correctPinScreen && (
            <div
              className="absolute pointer-events-none"
              style={{ left: correctPinScreen.x, top: correctPinScreen.y, transform: 'translate(-50%, -100%)', zIndex: 21 }}
            >
              <CorrectPinSVG />
            </div>
          )}

          {/* Dashed distance line */}
          {result && resultGuessPinScreen && correctPinScreen && result.correctFloor === selectedFloor && result.guessedFloor === selectedFloor && (
            <svg className="absolute inset-0 pointer-events-none" width="100%" height="100%" style={{ zIndex: 15 }}>
              <line
                x1={resultGuessPinScreen.x} y1={resultGuessPinScreen.y}
                x2={correctPinScreen.x} y2={correctPinScreen.y}
                stroke="#f59e0b" strokeWidth="2" strokeDasharray="6,4"
              />
            </svg>
          )}

          {/* Scale bar */}
          <ScaleBar zoom={zoom} />

          {/* Zoom controls — larger tap targets on mobile */}
          <div className="absolute bottom-2 right-2 flex flex-col gap-1 z-30 pointer-events-auto">
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); zoomAt(1.3) }}
              className="w-9 h-9 sm:w-7 sm:h-7 bg-slate-800/90 border-2 border-[var(--gg-edge)] rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-700 transition-colors">
              <ZoomIn className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </button>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); zoomAt(0.77) }}
              className="w-9 h-9 sm:w-7 sm:h-7 bg-slate-800/90 border-2 border-[var(--gg-edge)] rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-700 transition-colors">
              <ZoomOut className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
            </button>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); resetView() }}
              className="w-9 h-9 sm:w-7 sm:h-7 bg-slate-800/90 border-2 border-[var(--gg-edge)] rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-700 transition-colors">
              <Maximize2 className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
            </button>
          </div>
        </div>

        {/* Confirm button */}
        {!hasGuessed && (
          <div className="px-2.5 py-2 border-t border-slate-700/60 shrink-0">
            <button
              disabled={!guessPin}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => guessPin && onGuess(guessPin.x, guessPin.y, selectedFloor, selectedBuilding)}
              className="w-full py-2.5 rounded-lg font-semibold text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed enabled:bg-indigo-600 enabled:hover:bg-indigo-500 enabled:text-white"
            >
              {guessPin ? 'Zatwierdź zgadywankę' : 'Kliknij na mapie'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
