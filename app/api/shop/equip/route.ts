import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { CATEGORY_TO_FIELD, EQUIPPED_SELECT, getEquippedId } from '@/lib/equipCategory'
import { invalidateCosmetics } from '@/lib/cosmetics'

const schema = z.object({ itemId: z.int32().positive() })

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body: unknown = await request.json().catch(() => null)
    const parsed = schema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const userId = parseInt(session.user.id)
    const { itemId } = parsed.data

    const [inv, item] = await Promise.all([
      prisma.userInventory.findUnique({ where: { userId_itemId: { userId, itemId } } }),
      prisma.shopItem.findUnique({ where: { id: itemId }, select: { id: true, category: true } }),
    ])

    if (!inv) return NextResponse.json({ error: 'Nie posiadasz tego przedmiotu' }, { status: 403 })
    if (!item) return NextResponse.json({ error: 'Przedmiot nie istnieje' }, { status: 404 })

    if (item.category === 'sticker') {
      return NextResponse.json({ error: 'Naklejki się nie zakłada: wysyłasz ją na czacie.' }, { status: 400 })
    }
    const userField = CATEGORY_TO_FIELD[item.category]
    if (!userField) return NextResponse.json({ error: 'Tego przedmiotu nie można założyć' }, { status: 400 })

    // Un-equip any previously equipped item in the same category
    const currentUser = await prisma.user.findUnique({ where: { id: userId }, select: { [userField]: true } })
    const currentEquippedId = getEquippedId(currentUser, userField)

    // Run in transaction
    await prisma.$transaction(async (tx) => {
      if (currentEquippedId && currentEquippedId !== itemId) {
        const prevInv = await tx.userInventory.findUnique({
          where: { userId_itemId: { userId, itemId: currentEquippedId } },
        })
        if (prevInv) {
          await tx.userInventory.update({
            where: { userId_itemId: { userId, itemId: currentEquippedId } },
            data: { isEquipped: false },
          })
        }
      }
      await tx.userInventory.update({
        where: { userId_itemId: { userId, itemId } },
        data: { isEquipped: true, equippedAt: new Date() },
      })
      await tx.user.update({ where: { id: userId }, data: { [userField]: itemId } })
    })

    const updatedUser = await prisma.user.findUnique({
      where: { id: userId },
      select: EQUIPPED_SELECT,
    })

    // Every chip, chat seat and ranking row reads the look through this cache.
    invalidateCosmetics(userId)
    return NextResponse.json({ success: true, ...updatedUser })
  } catch (err) {
    console.error('[shop equip]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
