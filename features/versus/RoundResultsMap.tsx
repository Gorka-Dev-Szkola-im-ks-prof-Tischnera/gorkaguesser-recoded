'use client'

import React from 'react'
import type { Floor } from '@/lib/constants'
import { ggArt } from '@/lib/ggAssets'
import { GuessPinDecor } from '@/components/guessPins'
import { CARD, PLAYER_COLORS, TAPE } from '@/features/versus/versusTheme'
import type { PlayerRoundResult } from '@/features/versus/versusTypes'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Post-round read-only map with all guess pins ──────────────────────────────

export function RoundResultsMap({
  results,
  panorama,
  selfUsername,
}: {
  results: PlayerRoundResult[]
  panorama: { floor: number; x: number; y: number }
  selfUsername: string
}) {
  const containerRef = React.useRef<HTMLDivElement>(null)
  const imgRef = React.useRef<HTMLImageElement>(null)
  const [activeFloor, setActiveFloor] = React.useState<Floor>(panorama.floor as Floor)
  const [zoom, setZoom] = React.useState(1)
  const [pan, setPan] = React.useState({ x: 0, y: 0 })

  const initView = React.useCallback(() => {
    const c = containerRef.current
    const img = imgRef.current
    if (!c || !img || !img.naturalWidth) return
    const scale = Math.min(c.clientWidth / img.naturalWidth, c.clientHeight / img.naturalHeight, 1)
    setPan({ x: (c.clientWidth - img.naturalWidth * scale) / 2, y: (c.clientHeight - img.naturalHeight * scale) / 2 })
    setZoom(scale)
  }, [])

  const dragRef = React.useRef({ active: false, startX: 0, startY: 0, panX: 0, panY: 0 })
  const movedRef = React.useRef(false)

  const handleWheel = React.useCallback((e: WheelEvent) => {
    e.preventDefault()
    const container = containerRef.current
    if (!container) return
    const rect = container.getBoundingClientRect()
    const mouseX = e.clientX - rect.left
    const mouseY = e.clientY - rect.top
    const factor = e.deltaY > 0 ? 0.85 : 1.18
    setZoom((prevZoom: number) => {
      const nz = Math.max(0.1, Math.min(5, prevZoom * factor))
      setPan((prevPan: { x: number; y: number }) => ({
        x: mouseX - (mouseX - prevPan.x) * (nz / prevZoom),
        y: mouseY - (mouseY - prevPan.y) * (nz / prevZoom),
      }))
      return nz
    })
  }, [])

  React.useEffect(() => {
    const el = containerRef.current
    if (!el) return
    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [handleWheel])

  function toScreen(nx: number, ny: number) {
    return { x: nx * zoom + pan.x, y: ny * zoom + pan.y }
  }

  const imgSrc = `/maps/gg_floor_${activeFloor}.png`
  const correctScreen = toScreen(panorama.x, panorama.y)

  const guessesOnFloor = results.filter((r) => r.guessFloor === activeFloor && r.guessX !== undefined && r.guessY !== undefined)

  return (
    <div className={`gg-graph flex h-full flex-col overflow-hidden ${CARD}`}>
      {/* Floor tabs */}
      <div className="flex shrink-0 gap-1 border-b-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] p-1.5">
        {[1, 2, 3, 4, 5].map((f) => (
          <button
            key={f}
            onClick={() => setActiveFloor(f as Floor)}
            className={`flex-1 cursor-pointer py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] transition-colors duration-150 ${
              activeFloor === f
                ? 'border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] text-[#141118] shadow-[2px_2px_0_rgb(0_0_0_/_0.45)]'
                : 'border-2 border-dashed border-[#5E4F7C] text-[#C2B2D8] hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]'
            }`}
          >
            P{f}
            {f === panorama.floor && <span className="ml-1 text-[9px]">★</span>}
          </button>
        ))}
      </div>

      {/* Map */}
      <div
        ref={containerRef}
        className="relative overflow-hidden flex-1"
        style={{ minHeight: 0, touchAction: 'none' }}
        onPointerDown={(e) => {
          dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y }
          movedRef.current = false
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return
          const dx = e.clientX - dragRef.current.startX
          const dy = e.clientY - dragRef.current.startY
          if (!movedRef.current && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) movedRef.current = true
          if (movedRef.current) setPan({ x: dragRef.current.panX + dx, y: dragRef.current.panY + dy })
        }}
        onPointerUp={() => { dragRef.current.active = false }}
      >
        <img
          ref={imgRef}
          key={activeFloor}
          src={imgSrc}
          alt={`Piętro ${activeFloor}`}
          draggable={false}
          className="absolute top-0 left-0 pointer-events-none"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: '0 0', imageRendering: 'crisp-edges', maxWidth: 'none' }}
          onLoad={initView}
        />

        {/* SVG lines from each guess to correct location */}
        {activeFloor === panorama.floor && (
          <svg className="absolute inset-0 pointer-events-none" width="100%" height="100%" style={{ zIndex: 10 }}>
            {guessesOnFloor.map((r, i) => {
              const gs = toScreen(r.guessX!, r.guessY!)
              return (
                <line key={r.username}
                  x1={gs.x} y1={gs.y} x2={correctScreen.x} y2={correctScreen.y}
                  stroke={PLAYER_COLORS[i % PLAYER_COLORS.length]} strokeWidth="3" strokeDasharray="7,5" opacity="0.85"
                />
              )
            })}
          </svg>
        )}

        {/* Correct location pin */}
        {activeFloor === panorama.floor && (
          <div className="pointer-events-none absolute" style={{ left: correctScreen.x, top: correctScreen.y, transform: 'translate(-50%, -100%)', zIndex: 22 }}>
            <img
              src={ggArt('pinTarget')}
              alt=""
              aria-hidden
              draggable={false}
              className="w-[48px] max-w-none"
              style={{ filter: 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.4))' }}
            />
            <span
              className="absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-1.5 py-px font-mono text-[9px] font-bold text-[#141118]"
            >
              CEL
            </span>
          </div>
        )}

        {/* Player guess pins */}
        {guessesOnFloor.map((r, i) => {
          const color = PLAYER_COLORS[i % PLAYER_COLORS.length]
          const gs = toScreen(r.guessX!, r.guessY!)
          const mine = r.username === selfUsername
          return (
            <div key={r.username} className="pointer-events-none absolute" style={{ left: gs.x, top: gs.y, transform: 'translate(-50%, -100%)', zIndex: 20 }}>
              {/* Each player's own earned pin effect, drawn behind the cut-out
                  so it never covers the tip — which is the whole point of this
                  map, since the dashed line to the target starts there. */}
              <GuessPinDecor effect={r.pinEffect} width={34} height={34} />
              <img
                src={ggArt(mine ? 'pinYou' : 'pinRival')}
                alt=""
                aria-hidden
                draggable={false}
                className="relative w-[34px] max-w-none"
                style={{ filter: 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.4))' }}
              />
              <span
                className="absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap border-2 border-[var(--gg-edge)] px-1.5 py-px font-mono text-[9px] font-bold"
                style={{ background: color, color: '#141118' }}
              >
                {r.displayName || r.username}
              </span>
            </div>
          )
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-2 border-t-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-2">
        <span className={`${TAPE} bg-[var(--gg-lime)] text-[#141118]`}>Cel</span>
        {results.filter((r) => r.guessX !== undefined).map((r, i) => (
          <span
            key={r.username}
            className={TAPE}
            style={{ background: PLAYER_COLORS[i % PLAYER_COLORS.length], color: '#141118' }}
          >
            {r.displayName || r.username}
          </span>
        ))}
      </div>
    </div>
  )
}
