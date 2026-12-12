import type { ServerToClientEvents } from '@/lib/versusTypes'
import { MODE_RULES, normalizeTeam, sanitizeCoopLevel, seatLimit } from '@/lib/versusModes'
import { containsProfanity } from '@/lib/profanity'
import { prisma } from '@/lib/prisma'
import { io, type VersusSocket } from './io'
import { rooms } from './roomState'
import { getRoomState } from './roomView'
import {
  sanitizeGamemode,
  sanitizeRestriction,
  sanitizeModifiers,
  sanitizeTimePerRound,
  sanitizeRounds,
  sanitizeMaxPlayers,
  sanitizeStartHp,
  sanitizeGuessStressPercent,
} from './sanitize'
import { pickRandomPanoramaIds, panoramaCountFor } from './panoramaPool'
import { cancelLobbyCountdown, evaluateLobbyStart } from './lobbyStart'
import { normalizeSettings } from './modes'
import { syncCoopSeat } from './modes/coop'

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

    player.ready = ready === true
    io!.to(code).emit('room_updated', getRoomState(room))
    // Everyone ready starts now; two or more ready start the short countdown;
    // an un-ready that drops below two cancels it. See lobbyStart.ts.
    evaluateLobbyStart(room, code)
  })

  // ── Mute Player ───────────────────────────────────────────────────────────

  socket.on('mute_player', (targetUsername) => {
    const code = socket.data.roomCode
    if (!code) return
    const room = rooms.get(code)
    if (!room || room.hostSocketId !== socket.id) return
    if (typeof targetUsername !== 'string') return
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
    // A quick match keeps the queue's settings (mode, seats, power-ups off):
    // whoever happens to be host there did not create the room.
    if (room.kind === 'quick') return
    if (!data || typeof data !== 'object') return

    /* A bot match is a rated 1v1 and has to stay one. Two of these settings
       would break that, so the host may not change them freely there:

       gamemode   only between the modes a bot plays (`botMatch` in
                  lib/versusModes.ts: Klasyk, Pojedynek). `best_score`
                  eliminates the lower scorer every round, so at 1v1 the match
                  ends after round one, and would settle a rating on a single
                  guess.
       maxPlayers raising it opens seats beside the bot. `finishGame` settles
                  the rating from the first non-bot seat, which need not be the
                  rated player, and the bot branch zeroes every player's
                  rewards, so a passer-by would play for nothing.

       Rounds, time, restriction, modifiers and guess stress are all fine: the
       bot reads them the same way a human does. */
    const isBotMatch = room.botMatch !== undefined
    const before = room.settings
    const draft = { ...before }

    // The client sends only the fields that changed; anything absent stays.
    if (data.gamemode !== undefined) {
      const gamemode = sanitizeGamemode(data.gamemode)
      if (!isBotMatch || MODE_RULES[gamemode].botMatch) draft.gamemode = gamemode
    }
    if (data.restriction !== undefined) draft.restriction = sanitizeRestriction(data.restriction)
    if (data.maxPlayers !== undefined && !isBotMatch) draft.maxPlayers = sanitizeMaxPlayers(data.maxPlayers, before.maxPlayers)
    if (data.timePerRound !== undefined) draft.timePerRound = sanitizeTimePerRound(data.timePerRound, before.timePerRound)
    if (data.modifiers !== undefined) draft.modifiers = sanitizeModifiers(data.modifiers)
    if (data.guessStress !== undefined) draft.guessStress = data.guessStress === true
    if (data.guessStressPercent !== undefined) draft.guessStressPercent = sanitizeGuessStressPercent(data.guessStressPercent, before.guessStressPercent)
    if (data.startHp !== undefined) draft.startHp = sanitizeStartHp(data.startHp, before.startHp)
    if (data.coopLevel !== undefined) draft.coopLevel = sanitizeCoopLevel(data.coopLevel, before.coopLevel)
    if (data.rounds !== undefined) draft.rounds = sanitizeRounds(data.rounds, draft.gamemode, before.rounds)
    // Power-ups (lib/versusPowerUps.ts); normalizeSettings keeps them off in a bot match.
    if (data.powerUps !== undefined) draft.powerUps = data.powerUps === true
    // Fitted to the mode: "no cap" (0) only in the last-seat modes, the
    // fixed blitz clock, two seats in a duel, and a bot match inside the bot
    // ladder's own limits.
    const next = normalizeSettings(draft, { botMatch: isBotMatch })

    const needRepick = panoramaCountFor(next) !== room.panoramaIds.length
      || next.rounds !== before.rounds
      || next.gamemode !== before.gamemode

    room.settings = next
    const version = ++room.settingsVersion
    // Węglarz sits down when the room turns `coop`, changes strength with
    // the level, and leaves when the room turns to anything else.
    syncCoopSeat(room)

    /* Un-ready and cancel BEFORE the await below. The repick used to run
       first: an all-ready start during that await began the game on the old
       panoramas, then this handler swapped `room.panoramaIds` underneath it
       and the round was scored against a different place than was shown.
       Bots stay ready: a bot has no socket to re-emit `set_ready`, and an
       unready bot would freeze the lobby for good. */
    room.players.forEach((p) => {
      if (!p.bot) p.ready = false
      p.hp = next.startHp
    })
    cancelLobbyCountdown(room, code)
    io!.to(code).emit('room_updated', getRoomState(room))

    if (needRepick) {
      try {
        const ids = await pickRandomPanoramaIds(panoramaCountFor(next))
        // Stale if the room moved on, or the host changed settings again.
        if (rooms.get(code) === room && room.status === 'lobby' && room.settingsVersion === version && ids.length > 0) {
          room.panoramaIds = ids
          io!.to(code).emit('room_updated', getRoomState(room))
        }
      } catch { /* the old panoramas still work */ }
    }

    prisma.room.update({
      where: { code },
      data: { gamemode: next.gamemode, rounds: next.rounds, timePerRound: next.timePerRound, maxPlayers: seatLimit(next), currentPlayers: room.players.size },
    }).catch(() => {})
  })

  // ── Pick a class (`class_teams` lobby) ──────────────────────────────────

  /* A seat whose account names a class (GorkaAPI, or the class clan) plays
     for it and cannot switch: otherwise a strong player could hop to
     whichever class is ahead. Everyone else picks here. */
  socket.on('set_team', (rawTeam, cb) => {
    const ack = typeof cb === 'function' ? cb : () => {}
    const code = socket.data.roomCode
    const room = code ? rooms.get(code) : undefined
    const player = room?.players.get(socket.id)
    if (!code || !room || !player) return ack(false, 'Nie jesteś w pokoju')
    if (room.status !== 'lobby') return ack(false, 'Klasę wybiera się w lobby')
    if (!MODE_RULES[room.settings.gamemode].teams) return ack(false, 'Ten tryb nie gra klasami')
    if (player.schoolClass) return ack(false, `Grasz za swoją klasę (${player.schoolClass})`)
    const team = normalizeTeam(rawTeam)
    if (!team || containsProfanity(team)) return ack(false, 'Podaj klasę, np. 2B')
    if (player.team !== team) {
      player.team = team
      io!.to(code).emit('room_updated', getRoomState(room))
    }
    ack(true)
    evaluateLobbyStart(room, code)
  })

  // ── Suggest Settings (non-host → host) ───────────────────────────────────

  socket.on('suggest_settings', (data) => {
    const code = socket.data.roomCode
    if (!code) return
    const room = rooms.get(code)
    if (!room || room.status !== 'lobby') return
    if (room.kind === 'quick') return // nothing to suggest: quick-match settings are fixed
    const player = room.players.get(socket.id)
    if (!player || room.hostSocketId === socket.id) return // host doesn't suggest to themselves
    if (!data || typeof data !== 'object') return

    const gamemode = data.gamemode !== undefined ? sanitizeGamemode(data.gamemode) : room.settings.gamemode
    const suggestion: Parameters<ServerToClientEvents['settings_suggestion']>[0] = {
      fromUsername: player.username,
      settings: {
        ...(data.gamemode !== undefined ? { gamemode } : {}),
        ...(data.rounds !== undefined ? { rounds: sanitizeRounds(data.rounds, gamemode, room.settings.rounds) } : {}),
        ...(data.timePerRound !== undefined ? { timePerRound: sanitizeTimePerRound(data.timePerRound, room.settings.timePerRound) } : {}),
        ...(data.modifiers !== undefined ? { modifiers: sanitizeModifiers(data.modifiers) } : {}),
        ...(data.startHp !== undefined ? { startHp: sanitizeStartHp(data.startHp, room.settings.startHp) } : {}),
        ...(data.coopLevel !== undefined ? { coopLevel: sanitizeCoopLevel(data.coopLevel) } : {}),
      },
    }
    if (Object.keys(suggestion.settings).length === 0) return

    const hostSocket = io!.sockets.sockets.get(room.hostSocketId)
    hostSocket?.emit('settings_suggestion', suggestion)
  })
}
