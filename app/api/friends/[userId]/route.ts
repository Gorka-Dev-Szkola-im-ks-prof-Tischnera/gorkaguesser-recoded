import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'

export async function POST(_req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const requesterId = parseInt(session.user.id)
  const { userId } = await params
  const addresseeId = parseInt(userId)

  if (requesterId === addresseeId) {
    return NextResponse.json({ error: 'Nie możesz dodać siebie' }, { status: 400 })
  }

  const existing = await prisma.friendship.findFirst({
    where: {
      OR: [
        { requesterId, addresseeId },
        { requesterId: addresseeId, addresseeId: requesterId },
      ],
    },
  })
  if (existing) {
    return NextResponse.json({ error: 'Zaproszenie już istnieje' }, { status: 409 })
  }

  await prisma.friendship.create({ data: { requesterId, addresseeId } })

  const requester = await prisma.user.findUnique({ where: { id: requesterId }, select: { username: true } })
  await createNotification(
    addresseeId,
    'friend_request',
    'Nowe zaproszenie',
    `${requester?.username} wysłał(a) Ci zaproszenie do znajomych`,
    `/profile/${requester?.username}`,
  )

  return NextResponse.json({ ok: true })
}

export async function PUT(req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const currentUserId = parseInt(session.user.id)
  const { userId } = await params
  const otherId = parseInt(userId)

  const { action } = await req.json() as { action: 'accept' | 'reject' | 'remove' }

  const friendship = await prisma.friendship.findFirst({
    where: {
      OR: [
        { requesterId: currentUserId, addresseeId: otherId },
        { requesterId: otherId, addresseeId: currentUserId },
      ],
    },
  })
  if (!friendship) return NextResponse.json({ error: 'Nie znaleziono zaproszenia' }, { status: 404 })

  if (action === 'accept') {
    if (friendship.addresseeId !== currentUserId) {
      return NextResponse.json({ error: 'Brak uprawnień' }, { status: 403 })
    }
    await prisma.friendship.update({ where: { id: friendship.id }, data: { status: 'accepted' } })
    const accepter = await prisma.user.findUnique({ where: { id: currentUserId }, select: { username: true } })
    await createNotification(
      friendship.requesterId,
      'friend_accepted',
      'Zaproszenie zaakceptowane',
      `${accepter?.username} jest teraz Twoim znajomym!`,
      `/profile/${accepter?.username}`,
    )
    return NextResponse.json({ ok: true })
  }

  if (action === 'reject' || action === 'remove') {
    await prisma.friendship.delete({ where: { id: friendship.id } })
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Nieznana akcja' }, { status: 400 })
}
