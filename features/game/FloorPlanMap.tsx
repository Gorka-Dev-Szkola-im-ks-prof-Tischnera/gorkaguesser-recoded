'use client'

import { useRef, useState, useCallback } from 'react'
import { FLOORS, type Floor } from '@/lib/constants'
import type { RoundResult } from './useGameStore'

interface Props {
  onGuess: (x: number, y: number, floor: Floor) => void
  hasGuessed: boolean
  result?: RoundResult | null
  className?: string
}

const FLOOR_IMAGES: Record<Floor, string> = {
  1: '/maps/gg_floor_1.png',
  2: '/maps/gg_floor_2.png',
  3: '/maps/gg_floor_3.png',
  4: '/maps/floor_4.png',
}

export default function FloorPlanMap({ onGuess, hasGuessed, result, className = '' }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [selectedFloor, setSelectedFloor] = useState<Floor>(1)
  const [guessPin, setGuessPin] = useState<{ x: number; y: number } | null>(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 })
  const mouseDownPos = useRef({ x: 0, y: 0 })
  const [availableFloors, setAvailableFloors] = useState<Set<Floor>>(new Set([1]))

  const handleImageLoad = (floor: Floor) => setAvailableFloors((prev) => new Set([...prev, floor]))
  const handleImageError = (floor: Floor) => setAvailableFloors((prev) => { const s = new Set(prev); s.delete(floor); return s })

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    mouseDownPos.current = { x: e.clientX, y: e.clientY }
    dragStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y }
    setIsDragging(true)
  }, [pan])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return
    const dx = e.clientX - dragStart.current.x
    const dy = e.clientY - dragStart.current.y
    setPan({ x: dragStart.current.panX + dx, y: dragStart.current.panY + dy })
  }, [isDragging])

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    setIsDragging(false)
    const movedX = Math.abs(e.clientX - mouseDownPos.current.x)
    const movedY = Math.abs(e.clientY - mouseDownPos.current.y)
    if (movedX > 5 || movedY > 5 || hasGuessed) return

    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const x = (e.clientX - rect.left - pan.x) / zoom
    const y = (e.clientY - rect.top - pan.y) / zoom
    setGuessPin({ x, y })
  }, [hasGuessed, pan, zoom])

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault()
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const mouseX = e.clientX - rect.left
    const mouseY = e.clientY - rect.top
    const mapX = (mouseX - pan.x) / zoom
    const mapY = (mouseY - pan.y) / zoom
    const delta = e.deltaY > 0 ? -0.1 : 0.1
    const newZoom = Math.max(0.5, Math.min(4, zoom + delta))
    setPan({ x: mouseX - mapX * newZoom, y: mouseY - mapY * newZoom })
    setZoom(newZoom)
  }, [pan, zoom])

  return (
    <div className={`flex flex-col bg-slate-900 rounded-lg overflow-hidden ${className}`}>
      {/* Floor tabs */}
      <div className="flex border-b border-slate-700">
        {FLOORS.map((floor) => (
          <button
            key={floor}
            onClick={() => setSelectedFloor(floor)}
            disabled={!availableFloors.has(floor)}
            className={`flex-1 py-2 text-sm font-medium transition-colors disabled:opacity-30 disabled:cursor-not-allowed
              ${selectedFloor === floor ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'}`}
          >
            P{floor}
          </button>
        ))}
      </div>

      {/* Map canvas */}
      <div
        ref={containerRef}
        className="relative flex-1 overflow-hidden cursor-crosshair select-none"
        style={{ minHeight: '240px' }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => setIsDragging(false)}
        onWheel={handleWheel}
      >
        {FLOORS.map((floor) => (
          <div
            key={floor}
            className="absolute inset-0"
            style={{ display: floor === selectedFloor ? 'block' : 'none' }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={FLOOR_IMAGES[floor]}
              alt={`Piętro ${floor}`}
              className="absolute top-0 left-0 max-w-none"
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: '0 0', imageRendering: 'crisp-edges' }}
              draggable={false}
              onLoad={() => handleImageLoad(floor)}
              onError={() => handleImageError(floor)}
            />
          </div>
        ))}

        {/* Player guess pin */}
        {guessPin && selectedFloor === (result?.guessedFloor ?? selectedFloor) && (
          <div
            className="absolute pointer-events-none z-10"
            style={{
              left: guessPin.x * zoom + pan.x,
              top: guessPin.y * zoom + pan.y,
              transform: 'translate(-50%, -100%)',
            }}
          >
            <div className="text-2xl drop-shadow-lg">📍</div>
          </div>
        )}

        {/* Correct location pin (after guess) */}
        {result && selectedFloor === result.correctFloor && (
          <div
            className="absolute pointer-events-none z-10"
            style={{
              left: result.correctX * zoom + pan.x,
              top: result.correctY * zoom + pan.y,
              transform: 'translate(-50%, -100%)',
            }}
          >
            <div className="text-2xl drop-shadow-lg">🎯</div>
          </div>
        )}

        {/* Line between pins */}
        {result && guessPin && result.correctFloor === result.guessedFloor && selectedFloor === result.correctFloor && (
          <svg className="absolute inset-0 pointer-events-none z-5 w-full h-full">
            <line
              x1={guessPin.x * zoom + pan.x}
              y1={guessPin.y * zoom + pan.y}
              x2={result.correctX * zoom + pan.x}
              y2={result.correctY * zoom + pan.y}
              stroke="#f59e0b"
              strokeWidth="2"
              strokeDasharray="6,4"
            />
          </svg>
        )}
      </div>

      {/* Confirm button */}
      {!hasGuessed && (
        <div className="p-3 border-t border-slate-700">
          <button
            disabled={!guessPin}
            onClick={() => guessPin && onGuess(guessPin.x, guessPin.y, selectedFloor)}
            className="w-full py-2 rounded-lg font-semibold text-sm transition-colors
              disabled:opacity-40 disabled:cursor-not-allowed
              enabled:bg-indigo-600 enabled:hover:bg-indigo-500 enabled:text-white"
          >
            {guessPin ? 'Zatwierdź zgadywankę' : 'Kliknij na mapie'}
          </button>
        </div>
      )}
    </div>
  )
}
