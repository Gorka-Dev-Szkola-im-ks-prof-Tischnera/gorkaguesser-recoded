import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const [items, owned] = await Promise.all([
      prisma.shopItem.findMany({ where: { isActive: true }, orderBy: { category: 'asc' } }),
      prisma.userInventory.findMany({
        where: { userId: parseInt(session.user.id) },
        select: { itemId: true },
      }),
    ])

    const ownedIds = new Set(owned.map((o) => o.itemId))
    return NextResponse.json(items.map((item) => ({ ...item, owned: ownedIds.has(item.id) })))
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
