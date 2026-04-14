import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

const CATEGORY_TO_FIELD: Record<string, 'equippedFrameId' | 'equippedThemeId' | 'equippedTitleId' | 'equippedFontId'> = {
  avatar_frame: 'equippedFrameId',
  profile_theme: 'equippedThemeId',
  title: 'equippedTitleId',
  font: 'equippedFontId',
}

const schema = z.object({
  category: z.enum(['avatar_frame', 'profile_theme', 'title', 'font']),
})

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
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
    const currentEquippedId = (currentUser as Record<string, unknown>)?.[userField] as number | null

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

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[shop unequip]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
