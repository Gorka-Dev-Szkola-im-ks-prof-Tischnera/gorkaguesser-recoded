'use client'

import { useState } from 'react'
import type { Floor } from '@/lib/constants'
import { ggArt } from '@/lib/ggAssets'
import { GuessPinDecor } from '@/components/guessPins'
import FloorPlanCanvas from '@/components/map/FloorPlanCanvas'
import { CARD, PLAYER_COLORS, TAPE } from '@/features/versus/versusTheme'
import type { PlayerRoundResult } from '@/features/versus/versusTypes'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

// ── Post-round read-only map with all guess pins ──────────────────────────────

/**
 * Every player's pin and the answer, on the same plan the round was guessed
 * on: components/map/FloorPlanCanvas, as the solo answer map
 * (features/game/FloorPlanMap) uses. It used to draw the PNG sheet itself, so
 * a player guessed on the vector plan and then read the answer off a
 * different drawing.
 *
 * Only the floors that hold a pin get a button: the answer's, and any floor
 * someone guessed on. The floor of your own guess carries the dot.
 */
export function RoundResultsMap({
  results,
  panorama,
  selfUsername,
}: {
  results: PlayerRoundResult[]
  panorama: { floor: number; x: number; y: number }
  selfUsername: string
}) {
  const correctFloor = panorama.floor as Floor
  const [activeFloor, setActiveFloor] = useState<Floor>(correctFloor)
  // A new round's results turn the map back to that round's answer floor.
  const [seenPanorama, setSeenPanorama] = useState(panorama)
  if (seenPanorama !== panorama) {
    setSeenPanorama(panorama)
    setActiveFloor(correctFloor)
  }

  // One colour per player for the whole map and the legend, in result order.
  const guessed = results.filter(
    (r): r is PlayerRoundResult & { guessX: number; guessY: number; guessFloor: number } =>
      r.guessX !== undefined && r.guessY !== undefined && r.guessFloor !== undefined,
  )
  const colourOf = (username: string) => PLAYER_COLORS[Math.max(0, guessed.findIndex((r) => r.username === username)) % PLAYER_COLORS.length]
  const floorChoices = [...new Set<Floor>([correctFloor, ...guessed.map((r) => r.guessFloor as Floor)])]
    .filter((f) => f >= 1 && f <= 5)
    .sort((a, b) => a - b)
  const mine = guessed.find((r) => r.username === selfUsername)
  const guessesHere = guessed.filter((r) => r.guessFloor === activeFloor)

  return (
    <div className={`gg-graph flex h-full flex-col overflow-hidden ${CARD}`}>
      <FloorPlanCanvas
        building="WF-1"
        floor={activeFloor}
        onFloorChange={setActiveFloor}
        floorChoices={floorChoices}
        floorMarks={mine ? [mine.guessFloor as Floor] : []}
        // Read-only and small: the legend and the zoom column would cover the
        // pins. Pinch, the wheel and + - 0 still zoom.
        legend={false}
        zoomControls={false}
        cursor="grab"
        label={`Wyniki rundy na planie, piętro ${activeFloor}. Strzałki przesuwają, plus i minus przybliżają.`}
        overlay={(api) => {
          const target = activeFloor === correctFloor ? api.toScreen(panorama.x, panorama.y) : null
          return (
            <>
              {/* Dashed line from each guess to the answer, under the pins. */}
              {target && (
                <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width={1} height={1} style={{ zIndex: 10 }}>
                  {guessesHere.map((r) => {
                    const g = api.toScreen(r.guessX, r.guessY)
                    return (
                      <line
                        key={r.username}
                        x1={g.left} y1={g.top} x2={target.left} y2={target.top}
                        stroke={colourOf(r.username)} strokeWidth="3" strokeDasharray="7,5" opacity="0.85"
                      />
                    )
                  })}
                </svg>
              )}

              {target && (
                <div className="pointer-events-none absolute" style={{ left: target.left, top: target.top, transform: 'translate(-50%, -100%)', zIndex: 22 }}>
                  <img
                    src={ggArt('pinTarget')}
                    alt=""
                    aria-hidden
                    draggable={false}
                    className="w-[44px] max-w-none"
                    style={{ filter: 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.4))' }}
                  />
                  <span className="absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-1.5 py-px font-mono text-[11px] font-bold text-[#141118]">
                    CEL
                  </span>
                </div>
              )}

              {guessesHere.map((r) => {
                const g = api.toScreen(r.guessX, r.guessY)
                const self = r.username === selfUsername
                return (
                  <div key={r.username} className="pointer-events-none absolute" style={{ left: g.left, top: g.top, transform: 'translate(-50%, -100%)', zIndex: self ? 21 : 20 }}>
                    {/* Each player's own earned pin effect, drawn behind the
                        cut-out so it never covers the tip, where the dashed
                        line to the answer starts. */}
                    <GuessPinDecor effect={r.pinEffect} width={34} height={34} />
                    <img
                      src={ggArt(self ? 'pinYou' : 'pinRival')}
                      alt=""
                      aria-hidden
                      draggable={false}
                      className="relative w-[34px] max-w-none"
                      style={{ filter: 'drop-shadow(2px 3px 0 rgb(0 0 0 / 0.4))' }}
                    />
                    <span
                      className="absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap border-2 border-[var(--gg-edge)] px-1.5 py-px font-mono text-[11px] font-bold"
                      style={{ background: colourOf(r.username), color: '#141118' }}
                    >
                      {r.displayName || r.username}
                    </span>
                  </div>
                )
              })}
            </>
          )
        }}
        className="min-h-0 flex-1"
      />

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-2 border-t-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] px-3 py-2">
        <span className={`${TAPE} bg-[var(--gg-lime)] text-[#141118]`}>Cel · P{correctFloor}</span>
        {guessed.map((r) => (
          <span
            key={r.username}
            className={TAPE}
            style={{ background: colourOf(r.username), color: '#141118' }}
          >
            {r.displayName || r.username}{r.guessFloor !== correctFloor ? ` · P${r.guessFloor}` : ''}
          </span>
        ))}
      </div>
    </div>
  )
}
