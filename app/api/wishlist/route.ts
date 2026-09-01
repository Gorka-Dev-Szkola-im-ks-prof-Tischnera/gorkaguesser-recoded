import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)

  const wishlist = await prisma.wishlistItem.findMany({
    where: { userId },
    include: {
      item: { select: { id: true, name: true, icon: true, imageUrl: true, price: true, currency: true, isActive: true } },
    },
    orderBy: { createdAt: 'asc' },
  })

  return NextResponse.json(wishlist.filter((w) => w.item.isActive).map((w) => w.item))
}
