import { io, type VersusSocket } from './io'
import { rooms } from './roomState'
import { applyGuess } from './roundLifecycle'
import { sanitizeChat } from './sanitize'

/** Registrar for in-round socket events. */
export function registerGameplayHandlers(socket: VersusSocket): void {
  // ── Submit Guess ──────────────────────────────────────────────────────────

  socket.on('submit_guess', async ({ guessedX, guessedY, guessedFloor }) => {
    const code = socket.data.roomCode
    if (!code) return
    const room = rooms.get(code)
    if (!room) return
    const player = room.players.get(socket.id)
    if (!player) return
    await applyGuess(room, code, player, guessedX, guessedY, guessedFloor)
  })

  // ── Chat (with anti-spam) ─────────────────────────────────────────────────

  socket.on('send_chat', (text) => {
    const code = socket.data.roomCode
    if (!code) return
    const room = rooms.get(code)
    const player = room?.players.get(socket.id)
    if (!player) return
    if (room!.mutedUsernames.has(player.username)) return
    if (/#guest$/.test(player.username)) return

    // Rate limit: max 3 messages per 3 seconds
    const now = Date.now()
    if (!socket.data.chatTimestamps) socket.data.chatTimestamps = []
    socket.data.chatTimestamps = socket.data.chatTimestamps.filter((t: number) => now - t < 3000)
    if (socket.data.chatTimestamps.length >= 3) return
    socket.data.chatTimestamps.push(now)

    const safe = sanitizeChat(text)
    if (!safe) return
    io!.to(code).emit('chat_message', { username: player.username, text: safe, timestamp: now })
  })
}
