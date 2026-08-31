import type { ServerToClientEvents } from '@/lib/versusTypes'
import { io, type VersusSocket } from './io'
import { rooms } from './roomState'
import { getRoomState } from './roomView'
import { startRound } from './roundLifecycle'
import { sanitizeGamemode, sanitizeRestriction, sanitizeModifiers } from './sanitize'
import { pickRandomPanoramaIds } from './panoramaPool'

/** Registrar for pre-game lobby socket events. */
export function registerLobbySettingsHandlers(socket: VersusSocket): void {
  // ── Set Ready ─────────────────────────────────────────────────────────────

  socket.on('set_ready', (ready) => {
    const code = socket.data.roomCode
    if (!code) return
    const room = rooms.get(code)
    if (!room || room.status !== 'lobby') return
    const player = room.players.get(socket.id)
    if (!player) return

    player.ready = ready
    const players = Array.from(room.players.values())
    const isHost = room.hostSocketId === socket.id

    // Host cancels ready → cancel countdown
    if (isHost && !ready && room.countdownTimer) {
      clearTimeout(room.countdownTimer)
      room.countdownTimer = undefined
      room.countdownEndsAt = undefined
      io!.to(code).emit('lobby_countdown_cancelled')
    }

    io!.to(code).emit('room_updated', getRoomState(room))

    // All ≥2 players ready → start immediately
    if (players.length >= 2 && players.every((p) => p.ready)) {
      if (room.countdownTimer) { clearTimeout(room.countdownTimer); room.countdownTimer = undefined }
      room.countdownEndsAt = undefined
      startRound(room, code)
      return
    }

    // Host marked ready with ≥2 players → start 60s countdown
    if (isHost && ready && players.length >= 2 && !room.countdownTimer) {
      const endsAt = Date.now() + 60_000
      room.countdownEndsAt = endsAt
      io!.to(code).emit('lobby_countdown', { endsAt })
      io!.to(code).emit('room_updated', getRoomState(room))
      room.countdownTimer = setTimeout(() => {
        room.countdownTimer = undefined
        room.countdownEndsAt = undefined
        startRound(room, code)
      }, 60_000)
    }
  })

  // ── Mute Player ───────────────────────────────────────────────────────────

  socket.on('mute_player', (targetUsername) => {
    const code = socket.data.roomCode
    if (!code) return
    const room = rooms.get(code)
    if (!room || room.hostSocketId !== socket.id) return
    room.mutedUsernames.add(targetUsername)
    // Notify the muted player directly so they can show an indicator
    const mutedEntry = Array.from(room.players.values()).find((p) => p.username === targetUsername)
    const mutedSocket = mutedEntry ? io!.sockets.sockets.get(mutedEntry.socketId) : null
    mutedSocket?.emit('you_were_muted')
    io!.to(code).emit('player_muted', targetUsername)
  })

  // ── Change Settings (host only, lobby only) ───────────────────────────────

  socket.on('change_settings', async (data) => {
    const code = socket.data.roomCode
    if (!code) return
    const room = rooms.get(code)
    if (!room || room.status !== 'lobby' || room.hostSocketId !== socket.id) return

    /* A bot match is a rated 1v1 and has to stay one. Two of these settings
       would break that, so the host may not change them there:

       gamemode   `best_score` eliminates the lower scorer every round, so at
                  1v1 the match ends after round one — and would settle a
                  rating on a single guess. Bot matches ship `standard` only.
       maxPlayers raising it opens seats beside the bot. `finishGame` settles
                  the rating from the first non-bot seat, which need not be the
                  rated player, and the bot branch zeroes every player's
                  rewards — so a passer-by would play for nothing.

       Rounds, time, restriction, modifiers and guess stress are all fine: the
       bot reads them the same way a human does. */
    const isBotMatch = room.botMatch !== undefined

    const settingsData = data as typeof data & { restriction?: unknown; guessStress?: unknown; guessStressPercent?: unknown }
    if (data.gamemode && !isBotMatch) room.settings.gamemode = sanitizeGamemode(data.gamemode)
    if (settingsData.restriction) room.settings.restriction = sanitizeRestriction(settingsData.restriction)
    if (data.maxPlayers && !isBotMatch) room.settings.maxPlayers = Math.min(Math.max(2, data.maxPlayers), 16)
    if (data.timePerRound !== undefined) room.settings.timePerRound = Math.max(0, data.timePerRound)
    if (data.modifiers) room.settings.modifiers = sanitizeModifiers(data.modifiers)
    if (settingsData.guessStress !== undefined) room.settings.guessStress = settingsData.guessStress === true
    if (typeof settingsData.guessStressPercent === 'number') room.settings.guessStressPercent = Math.min(75, Math.max(5, settingsData.guessStressPercent))

    // Re-pick panoramas if round count changed
    if (data.rounds !== undefined) {
      const newRounds = Math.min(Math.max(1, data.rounds), 20)
      room.settings.rounds = newRounds
      try {
        room.panoramaIds = await pickRandomPanoramaIds(newRounds)
      } catch {}
    }

    /* Reset ready states when the host changes settings — but never a bot's.
       A bot has no socket to re-emit `set_ready`; unreadying one
       means `players.every(p => p.ready)` can never be true again and the
       lobby is frozen for good. Same reason it is constructed `ready: true`. */
    room.players.forEach((p) => { if (!p.bot) p.ready = false })
    const hadCountdown = !!room.countdownTimer
    if (room.countdownTimer) { clearTimeout(room.countdownTimer); room.countdownTimer = undefined; room.countdownEndsAt = undefined }

    io!.to(code).emit('room_updated', getRoomState(room))
    if (hadCountdown) io!.to(code).emit('lobby_countdown_cancelled')
  })

  // ── Suggest Settings (non-host → host) ───────────────────────────────────

  socket.on('suggest_settings', (data) => {
    const code = socket.data.roomCode
    if (!code) return
    const room = rooms.get(code)
    if (!room || room.status !== 'lobby') return
    const player = room.players.get(socket.id)
    if (!player || room.hostSocketId === socket.id) return // host doesn't suggest to themselves

    const suggestion: Parameters<ServerToClientEvents['settings_suggestion']>[0] = {
      fromUsername: player.username,
      settings: {
        ...(data.gamemode ? { gamemode: sanitizeGamemode(data.gamemode) } : {}),
        ...(data.rounds !== undefined ? { rounds: Math.min(Math.max(1, data.rounds), 20) } : {}),
        ...(data.timePerRound !== undefined ? { timePerRound: Math.max(0, data.timePerRound) } : {}),
        ...(data.modifiers ? { modifiers: sanitizeModifiers(data.modifiers) } : {}),
      },
    }

    const hostSocket = io!.sockets.sockets.get(room.hostSocketId)
    hostSocket?.emit('settings_suggestion', suggestion)
  })
}
