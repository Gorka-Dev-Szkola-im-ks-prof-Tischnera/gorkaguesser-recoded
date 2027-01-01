'use client'

import type { CSSProperties } from 'react'
import type { PlanApi } from '@/components/map/FloorPlanCanvas'
import { floorLabel, type Floor } from '@/lib/constants'
import { EARN_RULES, POWER_UPS } from '@/lib/versusPowerUps'
import { POWER_UP_MAX_HELD, type PowerUpKey, type PowerUpSelfState } from '@/lib/versusTypes'
import { POWER_UP_LOOK, powerUpBlocker } from '@/features/versus/match/usePowerUps'

/** Slot order is the key order: Q is the first slot, E the second. */
const SLOT_KEYS = ['Q', 'E'] as const
const HOW_TO_EARN = `Power-upa dostajesz za: ${EARN_RULES.join(', ')}.`

/**
 * The two power-ups in hand, over the hint in the corner: a tap, or Q and E. One that cannot be used right now stays readable and says why
 * when it is pressed; an empty slot says how to earn one. What happens is decided by the server (lib/socket/powerUps.ts).
 */
export function PowerUpTray({ self, phone, hasGuessed, timeUp, pending, onUse, onExplain }: {
  self: PowerUpSelfState
  phone: boolean
  hasGuessed: boolean
  timeUp: boolean
  pending: PowerUpKey | null
  onUse: (slot: 0 | 1) => void
  /** says one line on the screen */
  onExplain: (text: string) => void
}) {
  return (
    <div className="put" role="group" aria-label="Power-upy">
      {SLOT_KEYS.slice(0, POWER_UP_MAX_HELD).map((letter, k) => {
        const slot = k as 0 | 1
        const key = self.held[slot]
        if (!key) {
          return (
            <button key={letter} type="button" className="pu used wp8-empty" data-sfx="none" aria-label={`Pusty slot na power-upa. ${HOW_TO_EARN}`} onClick={() => onExplain(HOW_TO_EARN)}>
              <span aria-hidden className="wp8-slot">?</span><b>Pusty slot</b>
            </button>
          )
        }
        const def = POWER_UPS[key]
        const why = powerUpBlocker(self, key, { hasGuessed, timeUp, pending })
        return (
          <button key={letter} type="button" className={`pu ${why ? 'used' : ''}`} aria-disabled={why !== null || undefined} data-sfx={why ? 'nope' : 'none'} title={def.desc} aria-label={why ? `${def.label}. ${def.desc} Teraz nie: ${why}` : `Użyj: ${def.label}. ${def.desc}`} onClick={() => onUse(slot)}>
            <span aria-hidden className={`ic ${POWER_UP_LOOK[key].icon}`} />
            <b>{pending === key ? 'Używam…' : def.label}</b>
            {!phone && <span aria-hidden className="kc">{letter}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** What is on for you in this round, as strips next to the clock: more time, a hint, a clean photo, the shield. */
export function PowerUpStatus({ self }: { self: PowerUpSelfState }) {
  const on: [PowerUpKey, string][] = []
  if (self.deadlineAt) on.push(['extra_time', '+15 s na twoim zegarze'])
  if (self.hint?.kind === 'floor') on.push(['floor_hint', `Cel: ${floorLabel(self.hint.building, self.hint.floor as Floor)}`])
  if (self.hint?.kind === 'circle') on.push(['narrow', 'Cel w kole na mapie'])
  if (self.clearView) on.push(['clear_view', 'Czysty obraz'])
  if (self.shieldArmed) on.push(['shield', 'Tarcza czeka'])
  return on.map(([key, text]) => <span key={key} className="wp2-chip" style={{ background: POWER_UP_LOOK[key].color, color: '#141118' }}>{text}</span>)
}

/** The power-up that has just gone off, big for a moment, and then only its effect is left. */
export function PowerUpPop({ power }: { power: PowerUpKey }) {
  return (
    <div aria-hidden className="pupop" style={{ '--c': POWER_UP_LOOK[power].color } as CSSProperties}>
      <span className={`ic ${POWER_UP_LOOK[power].icon}`} /><b>{POWER_UPS[power].label}</b>
    </div>
  )
}

/** Zawężenie on the plan: the answer is somewhere in this circle. */
export function NarrowCircle({ api, x, y, r }: { api: PlanApi; x: number; y: number; r: number }) {
  const c = api.toScreen(x, y)
  const radius = r * api.k
  return <span aria-hidden className="wp8-circle" style={{ left: c.left - radius, top: c.top - radius, width: radius * 2, height: radius * 2 }} />
}
