import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'

export async function POST(req: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const senderId = parseInt(session.user.id)

  const { receiverId, itemId } = await req.json() as { receiverId: number; itemId: number }

  if (senderId === receiverId) {
    return NextResponse.json({ error: 'Nie możesz podarować przedmiotu sobie' }, { status: 400 })
  }

  const [sender, receiver, item] = await Promise.all([
    prisma.user.findUnique({ where: { id: senderId }, select: { username: true, coins: true, gems: true } }),
    prisma.user.findUnique({ where: { id: receiverId }, select: { id: true, username: true } }),
    prisma.shopItem.findUnique({ where: { id: itemId }, select: { id: true, name: true, price: true, currency: true, isActive: true } }),
  ])

  if (!sender) return NextResponse.json({ error: 'Sender not found' }, { status: 404 })
  if (!receiver) return NextResponse.json({ error: 'Odbiorca nie istnieje' }, { status: 404 })
  if (!item || !item.isActive) return NextResponse.json({ error: 'Przedmiot nie istnieje' }, { status: 404 })

  // Check receiver doesn't already own it
  const alreadyOwned = await prisma.userInventory.findUnique({
    where: { userId_itemId: { userId: receiverId, itemId } },
  })
  if (alreadyOwned) {
    return NextResponse.json({ error: 'Odbiorca już posiada ten przedmiot' }, { status: 409 })
  }

  // Check sender balance
  const balance = item.currency === 'coins' ? sender.coins : sender.gems
  if (balance < item.price) {
    return NextResponse.json({ error: 'Niewystarczające środki' }, { status: 402 })
  }

  // Deduct from sender + add to receiver inventory + remove from receiver's wishlist
  await prisma.$transaction([
    prisma.user.update({
      where: { id: senderId },
      data: item.currency === 'coins'
        ? { coins: { decrement: item.price } }
        : { gems: { decrement: item.price } },
    }),
    prisma.userInventory.create({ data: { userId: receiverId, itemId } }),
    prisma.wishlistItem.deleteMany({ where: { userId: receiverId, itemId } }),
  ])

  await createNotification(
    receiverId,
    'gift_received',
    'Otrzymałeś prezent!',
    `${sender.username} podarował Ci: ${item.name}`,
    '/profile',
  )

  return NextResponse.json({ ok: true })
}
