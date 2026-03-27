import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const userId = parseInt(session.user.id)

  const notification = await prisma.notification.findUnique({ where: { id: parseInt(id) } })
  if (!notification || notification.userId !== userId) {
    return NextResponse.json({ error: 'Nie znaleziono' }, { status: 404 })
  }

  const updated = await prisma.notification.update({
    where: { id: parseInt(id) },
    data: { read: true },
  })

  return NextResponse.json(updated)
}
