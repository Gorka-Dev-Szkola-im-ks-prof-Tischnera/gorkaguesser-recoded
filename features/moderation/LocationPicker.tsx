'use client'

import { useRef, useState, useCallback } from 'react'
import { FLOORS, type Floor } from '@/lib/constants'

interface PickerValue {
  x: number
  y: number
  floor: Floor
}

interface Props {
  value: PickerValue
  onChange: (x: number, y: number, floor: Floor) => void
}

const FLOOR_IMAGES: Partial<Record<Floor, string>> = {
  1: '/maps/gg_floor_1.png',
  2: '/maps/gg_floor_2.png',
  3: '/maps/gg_floor_3.png',
  4: '/maps/gg_floor_4.png',
  5: '/maps/gg_floor_5.png',
}

export default function LocationPicker({ value, onChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 })
  const mouseDownPos = useRef({ x: 0, y: 0 })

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
    if (movedX > 5 || movedY > 5) return

    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const x = (e.clientX - rect.left - pan.x) / zoom
    const y = (e.clientY - rect.top - pan.y) / zoom
    onChange(x, y, value.floor)
  }, [pan, zoom, value.floor, onChange])

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault()
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const mouseX = e.clientX - rect.left
    const mouseY = e.clientY - rect.top
    const mapX = (mouseX - pan.x) / zoom
    const mapY = (mouseY - pan.y) / zoom
    const factor = e.deltaY > 0 ? 0.85 : 1.18
    const newZoom = Math.max(0.08, Math.min(4, zoom * factor))
    setPan({ x: mouseX - mapX * newZoom, y: mouseY - mapY * newZoom })
    setZoom(newZoom)
  }, [pan, zoom])

  return (
    <div className="flex flex-col bg-slate-900 rounded-lg overflow-hidden border-2 border-[var(--gg-edge)]">
      {/* Floor tabs */}
      <div className="flex border-b border-slate-700">
        {FLOORS.map((floor) => (
          <button
            key={floor}
            type="button"
            onClick={() => onChange(value.x, value.y, floor)}
            className={`flex-1 py-2 text-sm font-medium transition-colors
              ${value.floor === floor ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'}`}
          >
            P{floor}
          </button>
        ))}
      </div>

      {/* Map canvas */}
      <div
        ref={containerRef}
        className="relative overflow-hidden cursor-crosshair select-none"
        style={{ height: '280px' }}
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
            style={{ display: floor === value.floor ? 'block' : 'none' }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={FLOOR_IMAGES[floor]}
              alt={`Piętro ${floor}`}
              className="absolute top-0 left-0 max-w-none"
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: '0 0', imageRendering: 'crisp-edges' }}
              draggable={false}
            />
          </div>
        ))}

        {/* Current pin */}
        <div
          className="absolute pointer-events-none z-10"
          style={{
            left: value.x * zoom + pan.x,
            top: value.y * zoom + pan.y,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <div className="text-2xl drop-shadow-lg">📍</div>
        </div>
      </div>

      {/* Coordinate readout */}
      <div className="px-3 py-2 border-t border-slate-700 text-xs text-slate-400 font-mono">
        x: {Math.round(value.x)}, y: {Math.round(value.y)} — Piętro {value.floor}
      </div>
    </div>
  )
}
