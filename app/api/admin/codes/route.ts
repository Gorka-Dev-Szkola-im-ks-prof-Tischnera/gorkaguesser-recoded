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

const createSchema = z.object({
  code: z.string().trim().toUpperCase().max(16).optional(),
  type: z.enum(['one_time', 'permanent']),
  coins: z.number().int().min(0).max(1_000_000),
  gems: z.number().int().min(0).max(1_000_000),
  expiresAt: z.string().datetime().optional(),
})

export async function GET() {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const codes = await prisma.redeemCode.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        redemptions: {
          select: { userId: true, redeemedAt: true, user: { select: { username: true } } },
          orderBy: { redeemedAt: 'desc' },
        },
        _count: { select: { redemptions: true } },
      },
    })
    return NextResponse.json(codes)
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const adminId = parseInt(session.user.id)

  const body = createSchema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.issues[0].message }, { status: 400 })

  const { type, coins, gems, expiresAt } = body.data
  let codeStr = body.data.code ? body.data.code.trim().toUpperCase() : null

  // Auto-generate if not provided, retry on collision
  if (!codeStr) {
    for (let attempt = 0; attempt < 10; attempt++) {
      const candidate = generateCode()
      const existing = await prisma.redeemCode.findUnique({ where: { code: candidate } })
      if (!existing) { codeStr = candidate; break }
    }
    if (!codeStr) return NextResponse.json({ error: 'Nie można wygenerować unikalnego kodu' }, { status: 500 })
  }

  try {
    const created = await prisma.redeemCode.create({
      data: {
        code: codeStr,
        type,
        coins,
        gems,
        createdBy: adminId,
        ...(expiresAt ? { expiresAt: new Date(expiresAt) } : {}),
      },
      include: { _count: { select: { redemptions: true } }, redemptions: true },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 'P2002') {
      return NextResponse.json({ error: 'Ten kod już istnieje' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
