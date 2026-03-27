import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function POST() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const result = await prisma.notification.updateMany({
    where: { userId: parseInt(session.user.id), read: false },
    data: { read: true },
  })

  return NextResponse.json({ updated: result.count })
}
