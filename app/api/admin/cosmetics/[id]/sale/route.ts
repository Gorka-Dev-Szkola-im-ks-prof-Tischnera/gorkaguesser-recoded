import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/adminAuth'
import { loadSeasonIndex } from '@/lib/seasonItems'
import { adminItem } from '../../adminItem'

const schema = z.object({
  salePercent: z.number().int().min(1).max(90),
  saleEndsAt: z.string().datetime(),
})

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const { id } = await params
    const itemId = parseInt(id)
    if (isNaN(itemId)) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const body = await request.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })

    const { salePercent, saleEndsAt } = parsed.data

    const item = await prisma.shopItem.findUnique({ where: { id: itemId }, select: { price: true } })
    if (!item) return NextResponse.json({ error: 'Nie znaleziono przedmiotu' }, { status: 404 })

    const updated = await prisma.shopItem.update({
      where: { id: itemId },
      data: {
        onSale: true,
        salePercent,
        originalPrice: item.price,
        saleEndsAt: new Date(saleEndsAt),
      },
    })

    return NextResponse.json(adminItem(updated, await loadSeasonIndex()))
  } catch (err) {
    console.error('[admin sale POST]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const { id } = await params
    const itemId = parseInt(id)
    if (isNaN(itemId)) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const updated = await prisma.shopItem.update({
      where: { id: itemId },
      data: { onSale: false, salePercent: 0, saleEndsAt: null },
    })

    return NextResponse.json(adminItem(updated, await loadSeasonIndex()))
  } catch (err) {
    console.error('[admin sale DELETE]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
