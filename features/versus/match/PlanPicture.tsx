import type { Building } from '@/lib/constants'

/** What part of the 2000 x 2000 plan space the pictures in public/gg/r/plans show: x, y, width, height (their viewBox). */
const CROP: Record<string, readonly [number, number, number, number]> = { 'WF-1': [10, 419, 1961, 1133], 'WF-2': [484, 706, 1011, 584.1] }

/** A small still picture of a floor with your pin on it. For a plan one can move about there is FloorPlanCanvas. */
export function PlanPicture({ building, floor, pin, label }: { building: Building; floor: number; pin: { x: number; y: number }; label: string }) {
  const [x, y, w, h] = CROP[building] ?? CROP['WF-1']
  return (
    <div className={`plan ${building === 'WF-2' ? 'plan-wf-' : 'plan-'}${floor} vwplan`} role="img" aria-label={label}>
      <span aria-hidden className="ic ic-pin mpin" style={{ left: `${((pin.x - x) / w) * 100}%`, top: `${((pin.y - y) / h) * 100}%` }} />
    </div>
  )
}
