'use client'

import { create } from 'zustand'
import type {
  PowerUpGrantReason,
  PowerUpKey,
  PowerUpSelfState,
  PowerUpUseResult,
} from '@/lib/versusTypes'
import { POWER_UP_REFUSALS } from '@/lib/versusPowerUps'
import type { VersusSocket } from './versusSocket'

/**
 * This tab's power-ups, as the server tells it (lib/socket/powerUps.ts).
 *
 * The listeners are attached once, with the socket's other permanent ones
 * (versusSocket.ts), so a grant that lands on the results screen or during a
 * reload is never missed. The tray (PowerUpTray.tsx) only draws this.
 */

export interface PowerUpGrantNotice {
  key: PowerUpKey
  reason: PowerUpGrantReason
  round: number
}

interface PowerUpStore {
  /** The last state the server sent this socket. Check `roomCode` before use. */
  self: PowerUpSelfState | null
  grant: PowerUpGrantNotice | null
  /** How many HP your own Tarcza took, and in which round. */
  block: { round: number; blocked: number } | null
  /** Who else used one, per round (the room only ever learns that much). */
  markers: { round: number; usernames: string[] }
  /** A use waiting for the server's answer. */
  pending: PowerUpKey | null
}

export const usePowerUpStore = create<PowerUpStore>(() => ({
  self: null,
  grant: null,
  block: null,
  markers: { round: 0, usernames: [] },
  pending: null,
}))

/** Attach the power-up events to the versus socket. Called once, by getVersusSocket. */
export function attachPowerUpListeners(s: VersusSocket): void {
  s.on('powerup:state', (state) => usePowerUpStore.setState({ self: state }))

  // A new match, possibly in the same room: the last match's tray, markers
  // and notices are not this one's. The round's own state follows at once.
  s.on('game_started', ({ roundNumber }) => {
    if (roundNumber !== 1) return
    usePowerUpStore.setState({ self: null, grant: null, block: null, markers: { round: 0, usernames: [] } })
  })

  s.on('powerup:granted', ({ key, reason, round }) => usePowerUpStore.setState({ grant: { key, reason, round } }))

  s.on('powerup:applied', ({ username, round, phase, blocked }) => {
    const st = usePowerUpStore.getState()
    if (phase === 'blocked') {
      usePowerUpStore.setState({ block: { round, blocked: blocked ?? 0 } })
      return
    }
    const prev = st.markers.round === round ? st.markers.usernames : []
    if (prev.includes(username)) return
    usePowerUpStore.setState({ markers: { round, usernames: [...prev, username] } })
  })

  s.on('powerup:hint', ({ round, hint }) => {
    const self = usePowerUpStore.getState().self
    if (self && self.round === round) usePowerUpStore.setState({ self: { ...self, hint } })
  })
}

const USE_TIMEOUT_MS = 8000

/**
 * Ask the server to use a held power-up. Resolves with its answer (or a
 * timeout, as a refusal); the new state also arrives as `powerup:state`.
 */
export function requestPowerUp(s: VersusSocket, key: PowerUpKey): Promise<PowerUpUseResult> {
  if (usePowerUpStore.getState().pending) {
    return Promise.resolve({ ok: false, error: POWER_UP_REFUSALS.usedThisRound })
  }
  usePowerUpStore.setState({ pending: key })
  return new Promise((resolve) => {
    s.timeout(USE_TIMEOUT_MS).emit('powerup:use', { key }, (err, res) => {
      const result: PowerUpUseResult = err ? { ok: false, error: POWER_UP_REFUSALS.failed } : res
      usePowerUpStore.setState((st) => ({ pending: null, self: result.state ?? st.self }))
      resolve(result)
    })
  })
}
