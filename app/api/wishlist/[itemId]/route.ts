import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { SEASON_ITEM_SELECT, isRetired, loadSeasonIndex, retiredMessage } from '@/lib/seasonItems'

/*
 * POST and DELETE /api/wishlist/<item id>: put a thing on the wish list, take it
 * off. A friend can give what is on it at any time (lib/gifting.ts), so only what
 * can still be had goes on it: a thing whose season is over is refused with 409.
 */

/** How many wishes that can still come true a player may have. */
const MAX_WISHES = 10

const itemParam = z.coerce.number().pipe(z.int32().positive())

export async function POST(_req: Request, { params }: { params: Promise<{ itemId: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)
  const parsed = itemParam.safeParse((await params).itemId)
  if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  const itemId = parsed.data

  const [item, wishes, seasons] = await Promise.all([
    prisma.shopItem.findUnique({ where: { id: itemId, isActive: true } }),
    prisma.wishlistItem.findMany({
      where: { userId, item: { isActive: true } },
      select: { itemId: true, item: { select: SEASON_ITEM_SELECT } },
    }),
    loadSeasonIndex(),
  ])
  if (!item) return NextResponse.json({ error: 'Przedmiot nie istnieje' }, { status: 404 })
  if (isRetired(item, seasons)) return NextResponse.json({ error: retiredMessage(item, seasons) }, { status: 409 })
  if (wishes.some((w) => w.itemId === itemId)) return NextResponse.json({ ok: true })
  if (wishes.filter((w) => !isRetired(w.item, seasons)).length >= MAX_WISHES) {
    return NextResponse.json({ error: `Lista życzeń może mieć max ${MAX_WISHES} przedmiotów` }, { status: 400 })
  }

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
  const parsed = itemParam.safeParse((await params).itemId)
  if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

  await prisma.wishlistItem.deleteMany({ where: { userId, itemId: parsed.data } })

  return NextResponse.json({ ok: true })
}
