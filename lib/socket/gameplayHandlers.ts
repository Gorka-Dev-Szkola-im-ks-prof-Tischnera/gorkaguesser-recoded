import type { VersusSocket } from './io'
import { rooms } from './roomState'
import { applyGuess } from './roundLifecycle'
import { spendPowerUp } from './powerUps'
import { POWER_UP_REFUSALS } from '@/lib/versusPowerUps'
import { registerChatHandlers } from './chat'

/** Registrar for in-round socket events. */
export function registerGameplayHandlers(socket: VersusSocket): void {
  // ── Submit Guess ──────────────────────────────────────────────────────────

  socket.on('submit_guess', async (data) => {
    if (!data || typeof data !== 'object') return
    const { guessedX, guessedY, guessedFloor, guessedBuilding } = data
    const code = socket.data.roomCode
    if (!code) return
    const room = rooms.get(code)
    if (!room) return
    const player = room.players.get(socket.id)
    if (!player) return
    await applyGuess(room, code, player, guessedX, guessedY, guessedFloor, guessedBuilding)
  })

  // ── Use a power-up (lib/socket/powerUps.ts checks everything) ─────────────

  socket.on('powerup:use', async (data, cb) => {
    const ack = typeof cb === 'function' ? cb : () => {}
    const code = socket.data.roomCode
    const room = code ? rooms.get(code) : undefined
    const player = room?.players.get(socket.id)
    if (!code || !room || !player) return ack({ ok: false, error: POWER_UP_REFUSALS.notPlaying })
    const key = data && typeof data === 'object' ? (data as { key?: unknown }).key : undefined
    try {
      ack(await spendPowerUp(room, code, player, key))
    } catch (e) {
      console.error('[powerup:use] failed', e)
      ack({ ok: false, error: POWER_UP_REFUSALS.failed })
    }
  })

  // ── Chat: lines, stickers, reactions, reports, history (./chat.ts) ──────

  registerChatHandlers(socket)
}
