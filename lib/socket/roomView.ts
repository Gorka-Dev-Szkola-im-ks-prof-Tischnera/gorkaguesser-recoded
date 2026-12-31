import type { RoomState } from '@/lib/versusTypes'
import { MODE_RULES } from '@/lib/versusModes'
import { getMode } from './modes'
import { roundCapFor } from './modes/shared'
import type { RoomData } from './types'

/**
 * The round cap players see: the rounds setting, or null when a last-seat
 * mode runs until one player is left. A fixed-length game can be short of
 * panoramas on a small database, so its cap is whatever was actually picked.
 */
export function roundCap(room: RoomData): number | null {
  return roundCapFor(room.settings, room.panoramaIds.length)
}

export function getRoomState(room: RoomData): RoomState {
  const hostPlayer = room.players.get(room.hostSocketId)
  const teams = MODE_RULES[room.settings.gamemode]?.teams ?? false
  return {
    code: room.code,
    hostUsername: hostPlayer?.username ?? '',
    // `seatToken` MUST come out here. It is a bearer credential for a scoring
    // seat, and this object goes to every player in the room: leaking it would
    // let anyone reclaim anyone else's seat.
    // `guess` comes out for the obvious reason: it is the answer. Only that
    // there is one goes out, while the round lasts.
    // `bot` comes out too: it carries the whole roster definition including the
    // taunt pools, and the client only needs to know that this seat is a bot
    // and which portrait to draw.
    // `schoolClass` stays on the server: only the team it decided goes out,
    // and only in the team mode.
    // `powerUps`, `deadlineAt` and `powerUpsEnabled` are secrets too: what a
    // seat holds, its hint, its shield and its own clock. Only the fact that
    // it used a power-up this round goes out.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    players: Array.from(room.players.values()).map(({ guess, seatToken, disconnectedAt, bot, schoolClass, team, powerUps, deadlineAt, powerUpsEnabled, ...p }) => ({
      ...p,
      disconnected: disconnectedAt !== null,
      isBot: bot !== undefined,
      botKey: bot?.key,
      ...(room.status === 'playing' ? { guessed: Boolean(guess) } : {}),
      ...(teams && !bot ? { team: team ?? null, teamLocked: Boolean(schoolClass) } : {}),
      ...(room.settings.powerUps && room.status !== 'lobby' && room.currentRound > 0 && powerUps?.usedRound === room.currentRound
        ? { usedPowerUp: true }
        : {}),
    })),
    status: room.status,
    currentRound: room.currentRound,
    totalRounds: roundCap(room),
    settings: room.settings,
    countdownEndsAt: room.countdownEndsAt,
    countdownMs: room.countdownMs,
    isPrivate: room.isPrivate,
    kind: room.kind,
    startBlocker: room.status === 'lobby' ? getMode(room.settings.gamemode).startBlocker(room) : null,
  }
}
