'use client'

import FloorPlanCanvas from '@/components/map/FloorPlanCanvas'
import { planName } from '@/components/redesign/map/PlanParts'
import { AVAILABLE_BUILDINGS, type Building, type Floor } from '@/lib/constants'

interface Props {
  value: { x: number; y: number; floor: Floor }
  onChange: (x: number, y: number, floor: Floor) => void
  building: Building
  /** shows the buildings over the plan, where there is more than one */
  onBuilding?: (building: Building) => void
  /** nothing has been picked yet, so there is no pin */
  empty?: boolean
  /** the floor is picked elsewhere: only the plan, with the zoom buttons on it */
  bare?: boolean
}

/**
 * Where a panorama was taken, on the same plan the game is guessed on: tap to put the pin down, drag it to adjust, pick the floor above it.
 * For the form players send a place with, and for the admin's and moderators' panel. In the 2000 x 2000 space of the plans.
 */
export default function LocationPicker({ value, onChange, building, onBuilding, empty = false, bare = false }: Props) {
  const { x, y, floor } = value
  const pick = (p: { x: number; y: number }) => onChange(p.x, p.y, floor)
  return (
    <div className={`wp13-plan ${bare ? 'bare' : ''}`}>
      <FloorPlanCanvas
        building={building}
        buildings={AVAILABLE_BUILDINGS}
        onBuildingChange={AVAILABLE_BUILDINGS.length > 1 ? onBuilding : undefined}
        floor={floor}
        onFloorChange={bare ? undefined : (next) => onChange(x, y, next)}
        floorMarks={empty ? [] : [floor]}
        head={bare ? null : undefined}
        zoomControls={bare ? 'inside' : true}
        legend={false}
        scaleBar={!bare}
        cursor="crosshair"
        label={`${planName(building, floor)}. Dotknij, żeby postawić pinezkę. Strzałki przesuwają plan, plus i minus przybliżają, Enter stawia pinezkę na środku.`}
        onTap={pick}
        pin={empty ? null : { x, y }}
        pinContent={<i className="wp13-dot" />}
        onPinDrag={pick}
        className="wp13-plan-in"
      />
    </div>
  )
}
