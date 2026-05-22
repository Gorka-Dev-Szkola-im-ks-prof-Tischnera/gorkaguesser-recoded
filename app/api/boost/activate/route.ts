import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const schema = z.object({
  itemId: z.number().int().positive(),
})

function resolveBoost(itemName: string): {
  field: 'xp' | 'coins'
  multiplier: number
  durationMs: number
} | null {
  const name = itemName.toLowerCase()
  if (name.includes('xp boost x2') || name.includes('xp boost ×2')) {
    return { field: 'xp', multiplier: 2.0, durationMs: 24 * 60 * 60 * 1000 }
  }
  if (name.includes('darmowy xp boost')) {
    return { field: 'xp', multiplier: 1.5, durationMs: 2 * 60 * 60 * 1000 }
  }
  if (name.includes('coins boost') || name.includes('coin boost')) {
    return { field: 'coins', multiplier: 1.5, durationMs: 12 * 60 * 60 * 1000 }
  }
  return null
}

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const { itemId } = parsed.data
    const userId = parseInt(session.user.id)

    const inv = await prisma.userInventory.findUnique({
      where: { userId_itemId: { userId, itemId } },
      include: { item: true },
    })

    if (!inv || inv.quantity <= 0) {
      return NextResponse.json({ error: 'Item not in inventory' }, { status: 404 })
    }
    if (inv.item.category !== 'boost' && inv.item.itemType !== 'consumable') {
      return NextResponse.json({ error: 'Not a boost item' }, { status: 400 })
    }

    const boost = resolveBoost(inv.item.name)
    if (!boost) {
      return NextResponse.json({ error: 'Unknown boost type' }, { status: 400 })
    }

    const now = new Date()
    const expiresAt = new Date(now.getTime() + boost.durationMs)

    const userUpdate =
      boost.field === 'xp'
        ? { xpBoostActiveUntil: expiresAt, xpBoostMultiplier: boost.multiplier }
        : { coinsBoostActiveUntil: expiresAt, coinsBoostMultiplier: boost.multiplier }

    await prisma.$transaction([
      inv.quantity > 1
        ? prisma.userInventory.update({
            where: { userId_itemId: { userId, itemId } },
            data: { quantity: { decrement: 1 } },
          })
        : prisma.userInventory.delete({
            where: { userId_itemId: { userId, itemId } },
          }),
      prisma.user.update({ where: { id: userId }, data: userUpdate }),
    ])

    return NextResponse.json({
      field: boost.field,
      multiplier: boost.multiplier,
      expiresAt: expiresAt.toISOString(),
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
