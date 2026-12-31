'use client'

import { useState } from 'react'
import FloorPlanCanvas, { type ViewCommand } from '@/components/map/FloorPlanCanvas'
import { GuessPinDecor } from '@/components/guessPins'
import { useKeys } from '@/components/redesign/app/useKeys'
import { Btn } from '@/components/redesign/ui'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { AVAILABLE_BUILDINGS, type Floor } from '@/lib/constants'
import { PUZZLE_SOLVE_THRESHOLD } from '@/lib/puzzle'
import { sfx } from '@/lib/redesign/sfx'
import type { PuzzlePin, PuzzleShot } from './puzzleTypes'

/** The player's pin, with whatever they wear on it, its tip in the middle of the bottom edge. */
export function OwnPin() {
  const { pinEffect } = useAppState()
  return (
    <span className="wp10-pin" role="img" aria-label="Twoja pinezka">
      <GuessPinDecor effect={pinEffect} width={36} height={38} drop />
      <span className="ic ic-pin mpin" />
    </span>
  )
}

const scored = (s: PuzzleShot) => (s.wrongFloor ? 'Złe piętro!' : s.score >= PUZZLE_SOLVE_THRESHOLD ? `${s.score} pkt!` : `${s.score} pkt, spróbuj bliżej`)

/** The plan of the school with the shots so far, a pin, and "Strzelam". Only the school is played: the gym has no puzzles. */
export function PuzzleMap({ shots, over, busy, shoot, active, phone }: { shots: PuzzleShot[]; over: boolean; busy: boolean; shoot: (pin: PuzzlePin) => void; /** the plan is on the screen and may have the keys */ active: boolean; phone: boolean }) {
  const last = shots.at(-1)
  const [floor, setFloor] = useState<Floor>(last?.floor ?? 1)
  const [placed, setPlaced] = useState<{ pin: PuzzlePin; /** the shot it is for */ shot: number } | null>(null)
  const [command, setCommand] = useState<ViewCommand | null>(null)

  const pin = placed?.shot === shots.length && !over ? placed.pin : null
  const here = pin?.floor === floor
  const ready = pin !== null && !busy
  const place = (at: { x: number; y: number }) => {
    if (!over) setPlaced({ pin: { x: Math.round(at.x), y: Math.round(at.y), floor }, shot: shots.length })
  }
  const zoom = (type: 'zoomIn' | 'zoomOut' | 'reset') => () => setCommand((c) => ({ seq: (c?.seq ?? 0) + 1, type }))

  useKeys(
    {
      ' ': () => (ready ? shoot(pin) : false),
      '+': zoom('zoomIn'),
      '=': zoom('zoomIn'),
      '-': zoom('zoomOut'),
      '0': zoom('reset'),
      ...Object.fromEntries(([1, 2, 3, 4, 5] as const).map((f) => [String(f), () => setFloor(f)])),
    },
    active,
  )

  let says = 'Wybierz piętro i kliknij miejsce na planie.'
  if (pin) says = here ? 'Pinezka stoi. Strzelasz?' : 'Pinezka stoi na innym piętrze.'
  else if (last) says = scored(last)

  return (
    <div className="rww">
      <div className="pzm">
        <FloorPlanCanvas
          building="WF-1"
          buildings={AVAILABLE_BUILDINGS}
          onBuildingChange={() => {}}
          floor={floor}
          onFloorChange={setFloor}
          floorMarks={pin ? [pin.floor] : []}
          viewCommand={command}
          cursor={over ? undefined : 'crosshair'}
          onTap={(at) => {
            place(at)
            if (!over) sfx.play('pin')
          }}
          pin={here ? pin : null}
          pinContent={<OwnPin key={placed?.shot} />}
          onPinDrag={(at, phase) => {
            place(at)
            if (phase === 'end') sfx.play('pin')
          }}
          overlay={({ toScreen }) => shots.filter((s) => s.floor === floor).map((s, k) => <span key={k} className="pzgh" style={toScreen(s.x, s.y)}><b>{s.score}</b></span>)}
          legend={false}
          scaleBar={false}
          footer={
            <div className="mapfoot">
              <p className="gg-grow" role="status">{says}</p>
              <Btn off={!ready} onClick={() => ready && shoot(pin)}>Strzelam{!phone && <span aria-hidden className="kc wp10-kc">SPACJA</span>}</Btn>
            </div>
          }
        />
      </div>
    </div>
  )
}
