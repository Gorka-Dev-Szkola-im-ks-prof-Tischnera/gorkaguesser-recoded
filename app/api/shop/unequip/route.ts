import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { CATEGORY_TO_FIELD, EQUIPPABLE_CATEGORY_LIST, getEquippedId } from '@/lib/equipCategory'
import { invalidateCosmetics } from '@/lib/cosmetics'

const schema = z.object({
  category: z.enum(EQUIPPABLE_CATEGORY_LIST),
})

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body: unknown = await request.json().catch(() => null)
    const parsed = schema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const userId = parseInt(session.user.id)
    const { category } = parsed.data
    const userField = CATEGORY_TO_FIELD[category]

    // Find currently equipped item in this category
    const currentUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { [userField]: true },
    })
    const currentEquippedId = getEquippedId(currentUser, userField)

    await prisma.$transaction(async (tx) => {
      if (currentEquippedId) {
        const inv = await tx.userInventory.findUnique({
          where: { userId_itemId: { userId, itemId: currentEquippedId } },
        })
        if (inv) {
          await tx.userInventory.update({
            where: { userId_itemId: { userId, itemId: currentEquippedId } },
            data: { isEquipped: false },
          })
        }
      }
      await tx.user.update({ where: { id: userId }, data: { [userField]: null } })
    })

    invalidateCosmetics(userId)
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[shop unequip]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
