import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'

const schema = z.object({
  receiverId: z.number().int().positive(),
  itemId: z.number().int().positive(),
})

export async function POST(req: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const senderId = parseInt(session.user.id)

  const body = schema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.issues[0].message }, { status: 400 })
  const { receiverId, itemId } = body.data

  if (senderId === receiverId) {
    return NextResponse.json({ error: 'Nie możesz podarować przedmiotu sobie' }, { status: 400 })
  }

  const [sender, receiver, item] = await Promise.all([
    prisma.user.findUnique({ where: { id: senderId }, select: { username: true, isBanned: true } }),
    prisma.user.findUnique({ where: { id: receiverId }, select: { id: true, username: true } }),
    prisma.shopItem.findUnique({ where: { id: itemId }, select: { id: true, name: true, price: true, currency: true, isActive: true } }),
  ])

  if (!sender) return NextResponse.json({ error: 'Sender not found' }, { status: 404 })
  if (sender.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })
  if (!receiver) return NextResponse.json({ error: 'Odbiorca nie istnieje' }, { status: 404 })
  if (!item || !item.isActive) return NextResponse.json({ error: 'Przedmiot nie istnieje' }, { status: 404 })

  const alreadyOwned = await prisma.userInventory.findUnique({
    where: { userId_itemId: { userId: receiverId, itemId } },
  })
  if (alreadyOwned) {
    return NextResponse.json({ error: 'Odbiorca już posiada ten przedmiot' }, { status: 409 })
  }

  const deductField = item.currency === 'coins' ? 'coins' : 'gems'

  try {
    await prisma.$transaction(async (tx) => {
      // Atomic balance guard — updateMany only succeeds if balance is sufficient
      const guard = await tx.user.updateMany({
        where: { id: senderId, [deductField]: { gte: item.price } },
        data: { [deductField]: { decrement: item.price } },
      })
      if (guard.count === 0) throw new Error('insufficient_balance')
      await tx.userInventory.create({ data: { userId: receiverId, itemId } })
      await tx.wishlistItem.deleteMany({ where: { userId: receiverId, itemId } })
    })
  } catch (err) {
    if (err instanceof Error && err.message === 'insufficient_balance') {
      return NextResponse.json({ error: 'Niewystarczające środki' }, { status: 402 })
    }
    console.error('[gifts POST]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }

  await createNotification(
    receiverId,
    'gift_received',
    'Otrzymałeś prezent!',
    `${sender.username} podarował Ci: ${item.name}`,
    '/profile',
  )

  return NextResponse.json({ ok: true })
}
