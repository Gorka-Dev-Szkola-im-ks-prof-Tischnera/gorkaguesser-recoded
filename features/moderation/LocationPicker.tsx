'use client'

import type { Floor } from '@/lib/constants'
import { ggIcon } from '@/lib/ggAssets'
import FloorPlanCanvas from '@/components/map/FloorPlanCanvas'

interface PickerValue {
  x: number
  y: number
  floor: Floor
}

interface Props {
  value: PickerValue
  onChange: (x: number, y: number, floor: Floor) => void
}

/**
 * Where a panorama was taken, picked on the plan: tap to place, drag the pin
 * to adjust, the floor buttons to change floor. Used by the location
 * submission form, the admin upload and edit forms, and moderation.
 *
 * Draws on components/map/FloorPlanCanvas, the same plan the game is guessed
 * on (vector, or the PNG sheets with NEXT_PUBLIC_MAP_SVG=off), so a panorama
 * is placed on exactly the drawing players will later see. It used to pan and
 * zoom the PNG sheets on its own. Same 2000 x 2000 coordinates either way.
 */
export default function LocationPicker({ value, onChange }: Props) {
  return (
    <div className="flex flex-col overflow-hidden rounded-[3px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[3px_3px_0_var(--gg-shadow)]">
      <div className="gg-graph flex h-[320px] flex-col">
        <FloorPlanCanvas
          building="WF-1"
          floor={value.floor}
          onFloorChange={(floor) => onChange(value.x, value.y, floor)}
          floorMarks={[value.floor]}
          legend={false}
          cursor="crosshair"
          label={`Wybór miejsca na planie, piętro ${value.floor}. Dotknij, aby postawić pinezkę; strzałki przesuwają, plus i minus przybliżają.`}
          onTap={(p) => onChange(p.x, p.y, value.floor)}
          pin={{ x: value.x, y: value.y }}
          pinContent={
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={ggIcon('nature', 'map-pin')}
              alt=""
              aria-hidden
              draggable={false}
              width={32}
              height={32}
              className="block select-none"
              style={{ filter: 'drop-shadow(2px 3px 0 rgba(0,0,0,.45))' }}
            />
          }
          onPinDrag={(p) => onChange(p.x, p.y, value.floor)}
          className="min-h-0 flex-1"
        />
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
