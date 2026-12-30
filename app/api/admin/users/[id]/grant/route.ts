import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/adminAuth'

const bodySchema = z.object({
  coins: z.number().int().min(-100000).max(100000).optional(),
  gems: z.number().int().min(-100000).max(100000).optional(),
}).refine((d) => (d.coins ?? 0) !== 0 || (d.gems ?? 0) !== 0, {
  message: 'Podaj przynajmniej jedną wartość',
})

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = await params
  const userId = parseInt(id)
  if (isNaN(userId)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

  try {
    const body = bodySchema.safeParse(await request.json())
    if (!body.success) return NextResponse.json({ error: body.error.issues[0].message }, { status: 400 })

    const { coins = 0, gems = 0 } = body.data

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: {
          ...(coins !== 0 && { coins: { increment: coins } }),
          ...(gems !== 0 && { gems: { increment: gems } }),
        },
        select: { id: true, username: true, coins: true, gems: true },
      })
      // Taking currency away can leave less than what came from ads. That part must never be more than the whole,
      // or coins earned later would count as ad coins (lib/spend.ts).
      if (coins < 0 || gems < 0) {
        await tx.$executeRaw`
          UPDATE "User" SET
            "adCoins" = LEAST("adCoins", GREATEST(0, "coins")),
            "adGems" = LEAST("adGems", GREATEST(0, "gems"))
          WHERE "id" = ${userId}`
      }
      return user
    })
    return NextResponse.json(updated)
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
