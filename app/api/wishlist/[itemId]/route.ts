import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function POST(_req: Request, { params }: { params: Promise<{ itemId: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)
  const { itemId: itemIdStr } = await params
  const itemId = parseInt(itemIdStr)

  const count = await prisma.wishlistItem.count({ where: { userId } })
  if (count >= 10) {
    return NextResponse.json({ error: 'Lista życzeń może mieć max 10 przedmiotów' }, { status: 400 })
  }

  const item = await prisma.shopItem.findUnique({ where: { id: itemId, isActive: true } })
  if (!item) return NextResponse.json({ error: 'Przedmiot nie istnieje' }, { status: 404 })

  await prisma.wishlistItem.upsert({
    where: { userId_itemId: { userId, itemId } },
    update: {},
    create: { userId, itemId },
  })

  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ itemId: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)
  const { itemId: itemIdStr } = await params
  const itemId = parseInt(itemIdStr)

  await prisma.wishlistItem.deleteMany({ where: { userId, itemId } })

  return NextResponse.json({ ok: true })
}
