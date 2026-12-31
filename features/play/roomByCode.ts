import { cache } from 'react'
import { prisma } from '@/lib/prisma'
import { isRoomCode, seenRoom, type RoomLook } from './room'

/** The room somebody was invited to, or null when there is none (any more). For server components; the browser asks GET /api/versus/room. */
export const roomByCode = cache(async (code: string): Promise<RoomLook | null> => {
  if (!isRoomCode(code)) return null
  const room = await prisma.room.findUnique({ where: { code }, select: { hostId: true, currentPlayers: true, maxPlayers: true, status: true, gamemode: true } })
  if (!room) return null
  const host = await prisma.user.findUnique({ where: { id: room.hostId }, select: { username: true, displayName: true } })
  return seenRoom({ code, host: host?.displayName || host?.username || 'Ktoś z Górki', gamemode: room.gamemode, players: room.currentPlayers, maxPlayers: room.maxPlayers, status: room.status })
})
