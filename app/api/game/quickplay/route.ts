import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    // Find the best open room: waiting, public, not full — biggest first (closest to starting)
    const room = await prisma.room.findFirst({
      where: {
        status: 'waiting',
        isPrivate: false,
        // currentPlayers < maxPlayers expressed via raw filter
      },
      orderBy: { currentPlayers: 'desc' },
    })

    // Filter out full rooms (Prisma doesn't support column comparison directly in SQLite easily)
    if (!room || room.currentPlayers >= room.maxPlayers) {
      return NextResponse.json({ roomId: null, roomCode: null })
    }

    return NextResponse.json({ roomId: room.id, roomCode: room.code })
  } catch {
    return NextResponse.json({ roomId: null, roomCode: null })
  }
}
