import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const rooms = await prisma.room.findMany({
      // Private rooms are joined by code only. Quick-match and bot rooms are
      // written private too, so a 1v1 nobody can join never shows up here.
      where: { status: { in: ['waiting', 'playing'] }, isPrivate: false, currentPlayers: { gt: 0 } },
      orderBy: { createdAt: 'desc' },
      take: 20,
    })

    // For each room, we'd ideally fetch players from socket.io in-memory state,
    // but since that's server-side only, we return what we have in the DB.
    // The socket server keeps the real-time state; rooms API gives the shell.
    return NextResponse.json(rooms.map((r) => ({
      code: r.code,
      name: r.name,
      hostId: r.hostId,
      maxPlayers: r.maxPlayers,
      currentPlayers: r.currentPlayers,
      isPrivate: r.isPrivate,
      status: r.status,
      gamemode: r.gamemode,
      players: [], // real-time player list comes from socket
    })))
  } catch {
    return NextResponse.json([], { status: 200 })
  }
}
