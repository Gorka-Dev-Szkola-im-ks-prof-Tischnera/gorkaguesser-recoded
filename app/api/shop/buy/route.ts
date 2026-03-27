import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const schema = z.object({ itemId: z.number().int().positive() })

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const userId = parseInt(session.user.id)
    const [item, user, alreadyOwned] = await Promise.all([
      prisma.shopItem.findUnique({ where: { id: parsed.data.itemId } }),
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.userInventory.findUnique({ where: { userId_itemId: { userId, itemId: parsed.data.itemId } } }),
    ])

    if (!item || !item.isActive) return NextResponse.json({ error: 'Przedmiot niedostępny' }, { status: 404 })
    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (alreadyOwned) return NextResponse.json({ error: 'Już posiadasz ten przedmiot' }, { status: 409 })

    const effectivePrice = item.onSale ? Math.round(item.price * (1 - item.salePercent / 100)) : item.price

    if (item.currency === 'coins') {
      if (user.coins < effectivePrice) return NextResponse.json({ error: 'Za mało monet' }, { status: 402 })
      await prisma.$transaction([
        prisma.user.update({ where: { id: userId }, data: { coins: { decrement: effectivePrice } } }),
        prisma.userInventory.create({ data: { userId, itemId: item.id } }),
      ])
    } else {
      if (user.gems < effectivePrice) return NextResponse.json({ error: 'Za mało gemów' }, { status: 402 })
      await prisma.$transaction([
        prisma.user.update({ where: { id: userId }, data: { gems: { decrement: effectivePrice } } }),
        prisma.userInventory.create({ data: { userId, itemId: item.id } }),
      ])
    }

    return NextResponse.json({ success: true, itemName: item.name })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
