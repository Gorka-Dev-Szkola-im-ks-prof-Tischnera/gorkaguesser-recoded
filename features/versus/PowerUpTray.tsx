'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { PlanApi } from '@/components/map/FloorPlanCanvas'
import { KeyHint } from '@/features/game/screen/RoundHud'
import { floorLabel, type Floor } from '@/lib/constants'
import {
  GRANT_REASON_TEXT,
  POWER_UPS,
  POWER_UP_REFUSALS,
} from '@/lib/versusPowerUps'
import { POWER_UP_MAX_HELD, type PowerUpKey, type PowerUpSelfState } from '@/lib/versusTypes'
import { TAPE } from '@/features/versus/versusTheme'
import { usePowerUpStore } from '@/features/versus/powerUpStore'
import { serverSecondsUntil } from '@/features/versus/serverClock'
import './powerUps.css'

/* eslint-disable @next/next/no-img-element -- the die-cut icon art is
   served straight from /public at fixed sizes, as everywhere in versus. */

/**
 * Versus power-ups on screen: the tray (bottom right, over the map button),
 * the "dostajesz power-up" stamp, the status chips, the Zawężenie circle on
 * the map and the "użył power-upa" marker. Everything here only draws what
 * the server sent (powerUpStore.ts); every rule is checked again server-side.
 */

/** Slot order is the key order: Q is the first slot, E the second. */
const SLOT_KEYS = ['Q', 'E'] as const

/**
 * This tab's power-ups in this room and round. A state from the previous
 * round (the server's fresh one is a packet behind `game_started`) keeps the
 * tray but drops everything that was per round.
 */
export function usePowerUpSelf(roomCode: string | null | undefined, round: number): PowerUpSelfState | null {
  const self = usePowerUpStore((s) => s.self)
  return useMemo(() => {
    if (!self || !roomCode || self.roomCode !== roomCode) return null
    if (self.round === round) return self
    return { ...self, round, usedThisRound: null, deadlineAt: null, hint: null, clearView: false }
  }, [self, roomCode, round])
}

/**
 * Whole seconds until `at` (epoch ms on the server's clock, as every versus
 * deadline is), ticking; null when `at` is null.
 */
export function useSecondsUntil(at: number | null): number | null {
  const [tick, setTick] = useState<{ at: number; secs: number } | null>(null)
  useEffect(() => {
    if (at === null) return
    const update = () => setTick({ at, secs: serverSecondsUntil(at) })
    const first = setTimeout(update, 0)
    const id = setInterval(update, 500)
    return () => {
      clearTimeout(first)
      clearInterval(id)
    }
  }, [at])
  return at !== null && tick?.at === at ? tick.secs : null
}

/** Why this power-up cannot be used right now (Polish), or null when it can. */
export function powerUpBlocker(
  self: PowerUpSelfState,
  key: PowerUpKey,
  o: { hasGuessed: boolean; timeUp: boolean; pending: PowerUpKey | null },
): string | null {
  if (!self.enabled) return self.off === 'opted_out' ? POWER_UP_REFUSALS.optedOut : POWER_UP_REFUSALS.off
  if (o.pending) return 'Chwila, serwer odpowiada.'
  if (self.usedThisRound) return POWER_UP_REFUSALS.usedThisRound
  if (!self.allowed.includes(key)) return POWER_UP_REFUSALS.notAllowed
  if (key === 'shield') return self.shieldArmed ? POWER_UP_REFUSALS.shieldArmed : null
  if (o.hasGuessed) return POWER_UP_REFUSALS.guessed
  if (o.timeUp) return POWER_UP_REFUSALS.timeUp
  return null
}

// ── The tray ─────────────────────────────────────────────────────────────────

interface PowerUpTrayProps {
  self: PowerUpSelfState
  hasGuessed: boolean
  timeUp: boolean
  pending: PowerUpKey | null
  onUse: (slot: 0 | 1) => void
  /** Extra line over the slots (a refusal), or null. */
  note?: ReactNode
}

/**
 * Two slots over the map button. Tap on a phone, Q and E on a keyboard (the
 * key hint only shows for a fine pointer). A slot that cannot be used right
 * now is disabled and says why in its label and its accessible name.
 */
export function PowerUpTray({ self, hasGuessed, timeUp, pending, onUse, note }: PowerUpTrayProps) {
  const slots: (PowerUpKey | null)[] = Array.from({ length: POWER_UP_MAX_HELD }, (_, i) => self.held[i] ?? null)
  return (
    <div className="gg-pu-tray" role="group" aria-label="Power-upy">
      {note}
      {slots.map((key, i) => {
        const slot = i as 0 | 1
        if (!key) {
          return (
            <div key={`empty-${i}`} className="gg-pu-row">
              <span className="gg-pu-empty" title="Pusty slot. Power-upa zdobywasz za 400+ pkt w rundzie, 2 rundy z rzędu po 300+ albo na odrobienie strat.">
                <span aria-hidden>Pusty</span>
                <span className="sr-only">Pusty slot na power-upa</span>
              </span>
            </div>
          )
        }
        const def = POWER_UPS[key]
        const blocker = powerUpBlocker(self, key, { hasGuessed, timeUp, pending })
        const isPending = pending === key
        return (
          <div key={`${key}-${i}`} className="gg-pu-row">
            <span className="gg-pu-label" aria-hidden>
              {def.label}
              <small>{isPending ? 'Używam…' : blocker && self.usedThisRound ? 'Następna runda' : def.short}</small>
            </span>
            <button
              type="button"
              className="gg-pu-slot"
              style={{ ['--gg-pu-color' as string]: def.color, ['--gg-pu-ink' as string]: def.ink }}
              disabled={blocker !== null}
              data-pending={isPending ? '' : undefined}
              onClick={() => onUse(slot)}
              aria-label={blocker ? `${def.label}. ${def.desc} Teraz nie: ${blocker}` : `Użyj: ${def.label}. ${def.desc}`}
              title={`${def.label} [${SLOT_KEYS[slot]}]: ${def.desc}`}
            >
              <KeyHint className="gg-pu-key">{SLOT_KEYS[slot]}</KeyHint>
              <img src={def.icon} alt="" aria-hidden draggable={false} />
            </button>
          </div>
        )
      })}
    </div>
  )
}

/** A refusal over the tray, for a couple of seconds. */
export function PowerUpNote() {
  const error = usePowerUpStore((s) => s.error)
  const clearError = usePowerUpStore((s) => s.clearError)
  useEffect(() => {
    if (!error) return
    const t = setTimeout(clearError, 2600)
    return () => clearTimeout(t)
  }, [error, clearError])
  if (!error) return null
  return (
    <span key={error.id} role="status" className="gg-pu-note">
      {error.text}
    </span>
  )
}

// ── The stamp ────────────────────────────────────────────────────────────────

/**
 * "Dostajesz power-up!": stamped on whatever screen is up when one lands
 * (normally the round's results). Announced to screen readers. Absolute, so
 * the screen it sits on must be positioned; it moves only by `scale` and
 * `rotate`, and collapses to a still card under reduced motion (CSS).
 */
export function PowerUpGrantPop() {
  const grant = usePowerUpStore((s) => s.grant)
  const clearGrant = usePowerUpStore((s) => s.clearGrant)
  useEffect(() => {
    if (!grant) return
    const t = setTimeout(clearGrant, 2800)
    return () => clearTimeout(t)
  }, [grant, clearGrant])
  if (!grant) return null
  const def = POWER_UPS[grant.key]
  return (
    <div className="gg-pu-pop-wrap" role="status" aria-live="polite">
      <div key={grant.id} className="gg-pu-pop" style={{ ['--gg-pu-color' as string]: def.color }}>
        <span className="gg-pu-pop-icon">
          <img src={def.icon} alt="" aria-hidden draggable={false} />
        </span>
        <span>
          <span className="gg-pu-pop-title">Dostajesz power-up!</span>
          <span className="gg-pu-pop-line">
            {def.label} · {GRANT_REASON_TEXT[grant.reason]}
          </span>
        </span>
      </div>
    </div>
  )
}

// ── Status chips on the round's HUD ──────────────────────────────────────────

/** What is on for this seat this round: +15 s, a hint, clear view, the shield. */
export function PowerUpStatusChips({ self }: { self: PowerUpSelfState }) {
  const chips: { key: string; text: string; color: string; ink: string }[] = []
  if (self.deadlineAt) chips.push({ key: 'time', text: '+15 s na twoim zegarze', color: POWER_UPS.extra_time.color, ink: POWER_UPS.extra_time.ink })
  if (self.hint?.kind === 'floor') {
    chips.push({ key: 'floor', text: `Cel: ${floorLabel('WF-1', self.hint.floor as Floor)}`, color: POWER_UPS.floor_hint.color, ink: POWER_UPS.floor_hint.ink })
  }
  if (self.hint?.kind === 'circle') chips.push({ key: 'circle', text: 'Cel w kole na mapie', color: POWER_UPS.narrow.color, ink: POWER_UPS.narrow.ink })
  if (self.clearView) chips.push({ key: 'clear', text: 'Czysty obraz', color: POWER_UPS.clear_view.color, ink: POWER_UPS.clear_view.ink })
  if (self.shieldArmed) chips.push({ key: 'shield', text: 'Tarcza czeka', color: POWER_UPS.shield.color, ink: POWER_UPS.shield.ink })
  if (chips.length === 0) return null
  return (
    <span className="flex max-w-[min(260px,56vw)] flex-wrap gap-1.5" aria-live="polite">
      {chips.map((c) => (
        <span key={c.key} className={`${TAPE} -rotate-1`} style={{ background: c.color, color: c.ink }}>
          {c.text}
        </span>
      ))}
    </span>
  )
}

/** The room's only view of someone else's power-up: that they used one. */
export function PowerUpUsedTag({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-1.5 py-px font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#141118] ${className}`}
    >
      użył power-upa
    </span>
  )
}

/**
 * Phones have no live ranking, so the marker goes on the HUD: who used one
 * this round. Names only, never which one.
 */
export function PowerUpMarkersChip({ names }: { names: string[] }) {
  if (names.length === 0) return null
  return (
    <span className={`${TAPE} max-w-[min(240px,56vw)] rotate-1 bg-[rgb(11_7_19_/_0.82)] text-white sm:hidden`} role="status">
      <span className="truncate">
        {names.join(', ')} · {names.length > 1 ? 'użyli power-upów' : 'użył power-upa'}
      </span>
    </span>
  )
}

// ── Zawężenie on the plan ────────────────────────────────────────────────────

/** The circle that holds the answer, drawn in the map's overlay layer. */
export function NarrowCircle({ api, x, y, r }: { api: PlanApi; x: number; y: number; r: number }) {
  const c = api.toScreen(x, y)
  const radius = r * api.k
  return (
    <span
      aria-hidden
      className="gg-pu-circle"
      style={{ left: c.left - radius, top: c.top - radius, width: radius * 2, height: radius * 2, zIndex: 5 }}
    />
  )
}
