'use client'

import { useState } from 'react'
import FloorPlanCanvas, { type ViewCommand } from '@/components/map/FloorPlanCanvas'
import { GuessPinDecor } from '@/components/guessPins'
import { useKeys } from '@/components/redesign/app/useKeys'
import { Btn } from '@/components/redesign/ui'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { AVAILABLE_BUILDINGS, buildingOf, floorLabel, type Building, type Floor } from '@/lib/constants'
import { mappedFloors } from '@/lib/mapCoverage'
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

const scored = (s: PuzzleShot) => (s.wrongBuilding ? 'Zły budynek!' : s.wrongFloor ? 'Złe piętro!' : s.score >= PUZZLE_SOLVE_THRESHOLD ? `${s.score} pkt!` : `${s.score} pkt, spróbuj bliżej`)

/** The plan with the shots so far, a pin, and "Strzelam". */
export function PuzzleMap({ shots, over, busy, shoot, active, phone }: { shots: PuzzleShot[]; over: boolean; busy: boolean; shoot: (pin: PuzzlePin) => void; /** the plan is on the screen and may have the keys */ active: boolean; phone: boolean }) {
  const last = shots.at(-1)
  const [floor, setFloor] = useState<Floor>(last?.floor ?? 1)
  const [building, setBuilding] = useState<Building>(last?.building ?? 'WF-1')
  const floors = mappedFloors(building)
  const [placed, setPlaced] = useState<{ pin: PuzzlePin; /** the shot it is for */ shot: number } | null>(null)
  const [command, setCommand] = useState<ViewCommand | null>(null)

  const pin = placed?.shot === shots.length && !over ? placed.pin : null
  const on = (at: { building?: Building; floor: Floor }) => at.floor === floor && buildingOf(at.building) === building
  const here = pin !== null && on(pin)
  const ready = pin !== null && !busy
  const place = (at: { x: number; y: number }) => {
    if (!over) setPlaced({ pin: { x: Math.round(at.x), y: Math.round(at.y), floor, building }, shot: shots.length })
  }
  const enter = (next: Building) => {
    setBuilding(next)
    const has = mappedFloors(next)
    if (!has.includes(floor)) setFloor(has[has.length - 1])
  }
  const zoom = (type: 'zoomIn' | 'zoomOut' | 'reset') => () => setCommand((c) => ({ seq: (c?.seq ?? 0) + 1, type }))

  useKeys(
    {
      ' ': () => (ready ? shoot(pin) : false),
      '+': zoom('zoomIn'),
      '=': zoom('zoomIn'),
      '-': zoom('zoomOut'),
      '0': zoom('reset'),
      ...Object.fromEntries(floors.map((f) => [String(f), () => setFloor(f)])),
    },
    active,
  )

  let says = `Wybierz ${AVAILABLE_BUILDINGS.length > 1 ? 'budynek, ' : ''}piętro i kliknij miejsce na planie.`
  if (pin) says = here ? 'Pinezka stoi. Strzelasz?' : `Pinezka stoi na ${floorLabel(pin.building, pin.floor)}.`
  else if (last) says = scored(last)

  return (
    <div className="rww">
      <div className="pzm">
        <FloorPlanCanvas
          building={building}
          buildings={AVAILABLE_BUILDINGS}
          buildingMark={pin?.building ?? null}
          onBuildingChange={enter}
          floor={floor}
          onFloorChange={setFloor}
          floorMarks={pin?.building === building ? [pin.floor] : []}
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
          overlay={({ toScreen }) => shots.filter(on).map((s, k) => <span key={k} className="pzgh" style={toScreen(s.x, s.y)}><b>{s.score}</b></span>)}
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
