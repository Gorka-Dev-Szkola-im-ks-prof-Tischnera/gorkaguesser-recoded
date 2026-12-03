import { NextRequest, NextResponse } from 'next/server'
import { randomInt } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { requireAdmin } from '@/lib/adminAuth'

const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

// 12 characters from a CSPRNG: 31^12 is about 7.9e17 codes. The old 5-char
// Math.random codes (about 28.6M) could be enumerated from one account.
function generateCode() {
  return Array.from({ length: 12 }, () => CHARS[randomInt(CHARS.length)]).join('')
}

const schema = z.object({
  count: z.number().int().min(1).max(100),
  coins: z.number().int().min(0).max(1_000_000),
  gems: z.number().int().min(0).max(1_000_000),
})

export async function POST(req: NextRequest) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const adminId = parseInt(session.user.id)

  const body = schema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.issues[0].message }, { status: 400 })

  const { count, coins, gems } = body.data

  // Fetch all existing codes to avoid collisions
  const existing = new Set(
    (await prisma.redeemCode.findMany({ select: { code: true } })).map((r) => r.code)
  )

  const generated: string[] = []
  let attempts = 0
  while (generated.length < count && attempts < count * 20) {
    attempts++
    const candidate = generateCode()
    if (!existing.has(candidate) && !generated.includes(candidate)) {
      generated.push(candidate)
    }
  }

  if (generated.length < count) {
    return NextResponse.json({ error: 'Nie można wygenerować wystarczającej liczby unikalnych kodów' }, { status: 500 })
  }

  await prisma.redeemCode.createMany({
    data: generated.map((code) => ({
      code,
      type: 'one_time',
      coins,
      gems,
      createdBy: adminId,
    })),
  })

  return NextResponse.json({ codes: generated }, { status: 201 })
}
