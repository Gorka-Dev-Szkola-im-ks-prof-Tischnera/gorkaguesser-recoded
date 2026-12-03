import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function POST(_req: Request, { params }: { params: Promise<{ itemId: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { itemId: itemIdStr } = await params
    const itemId = parseInt(itemIdStr)
    if (isNaN(itemId)) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const userId = parseInt(session.user.id)

    const item = await prisma.shopItem.findUnique({ where: { id: itemId } })
    if (!item || !item.isActive) return NextResponse.json({ error: 'Przedmiot niedostępny' }, { status: 404 })
    if (!item.isDailyFree) return NextResponse.json({ error: 'Ten przedmiot nie jest darmowy' }, { status: 400 })

    const day = new Date().toISOString().slice(0, 10)
    const todayStart = new Date(day + 'T00:00:00.000Z')
    const alreadyClaimed = await prisma.dailyFreeClaim.findFirst({
      where: { userId, itemId, claimedAt: { gte: todayStart } },
    })
    if (alreadyClaimed) return NextResponse.json({ error: 'Już odebrano dzisiaj' }, { status: 409 })

    const existingInv = await prisma.userInventory.findUnique({ where: { userId_itemId: { userId, itemId } } })

    await prisma.$transaction([
      // `day` feeds the unique (userId, itemId, day) index, which is what stops
      // parallel claims: they all pass the stale findFirst above.
      prisma.dailyFreeClaim.create({ data: { userId, itemId, day } }),
      existingInv
        ? prisma.userInventory.update({ where: { userId_itemId: { userId, itemId } }, data: { quantity: { increment: 1 } } })
        : prisma.userInventory.create({ data: { userId, itemId } }),
    ])

    return NextResponse.json({ success: true, itemName: item.name })
  } catch (err) {
    if (err instanceof Error && (err as { code?: string }).code === 'P2002') {
      return NextResponse.json({ error: 'Już odebrano dzisiaj' }, { status: 409 })
    }
    console.error('[daily-free]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
