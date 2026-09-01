import type { RoomState } from '@/lib/versusTypes'
import type { RoomData } from './types'

export function getRoomState(room: RoomData): RoomState {
  const hostPlayer = room.players.get(room.hostSocketId)
  return {
    code: room.code,
    hostUsername: hostPlayer?.username ?? '',
    // `seatToken` MUST come out here. It is a bearer credential for a scoring
    // seat, and this object goes to every player in the room — leaking it would
    // let anyone reclaim anyone else's seat, and `finishGame` pays by username.
    // `guess` comes out for the obvious reason: it is the answer.
    // `bot` comes out too: it carries the whole roster definition including the
    // taunt pools, and the client only needs to know that this seat is a bot
    // and which portrait to draw.
    players: Array.from(room.players.values()).map(({ guess, seatToken, disconnectedAt, bot, ...p }) => ({
      ...p,
      disconnected: disconnectedAt !== null,
      isBot: bot !== undefined,
      botKey: bot?.key,
    })),
    status: room.status,
    currentRound: room.currentRound,
    totalRounds: room.panoramaIds.length,
    settings: room.settings,
    countdownEndsAt: room.countdownEndsAt,
  }
}
