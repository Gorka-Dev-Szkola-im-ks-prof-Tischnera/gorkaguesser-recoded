'use client'

import { useRef, useState, useCallback } from 'react'
import { FLOORS, type Floor } from '@/lib/constants'
import { ggIcon } from '@/lib/ggAssets'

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
    <div className="flex flex-col overflow-hidden rounded-[3px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[3px_3px_0_var(--gg-shadow)]">
      {/* Floor tabs */}
      <div className="flex border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)]">
        {FLOORS.map((floor) => (
          <button
            key={floor}
            type="button"
            onClick={() => onChange(value.x, value.y, floor)}
            className={`flex-1 border-r-2 border-[var(--gg-edge)] py-2 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-colors last:border-r-0
              ${value.floor === floor ? 'bg-[var(--gg-yellow)] text-[#141118]' : 'text-[#9587AE] hover:text-[var(--gg-pink)]'}`}
          >
            P{floor}
          </button>
        ))}
      </div>

      {/* Map canvas */}
      <div
        ref={containerRef}
        className="gg-graph relative overflow-hidden cursor-crosshair select-none"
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
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ggIcon('nature', 'map-pin')}
            alt=""
            aria-hidden
            draggable={false}
            width={32}
            height={32}
            style={{ filter: 'drop-shadow(2px 3px 0 rgba(0,0,0,.45))' }}
          />
        </div>
      </div>

      {/* Coordinate readout */}
      <div className="flex items-center gap-2 border-t-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] px-3 py-2">
        <span className="gg-meta">POZYCJA</span>
        <span className="font-num text-[13px] text-white tabular-nums">
          x {Math.round(value.x)} · y {Math.round(value.y)}
        </span>
        <span className="gg-meta ml-auto">PIĘTRO {value.floor}</span>
      </div>
    </div>
  )
}
