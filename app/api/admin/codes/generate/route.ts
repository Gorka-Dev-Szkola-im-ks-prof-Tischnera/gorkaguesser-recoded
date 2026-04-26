import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

function generateCode() {
  return Array.from({ length: 5 }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join('')
}

async function requireAdmin() {
  const session = await auth()
  if (!session?.user.isAdmin) return null
  return session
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
