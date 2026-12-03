import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { requireAdmin, allowStepUpAttempt } from '@/lib/adminAuth'

export async function POST(request: NextRequest) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await request.json().catch(() => ({}))
  if (!body?.password || typeof body.password !== 'string') {
    return NextResponse.json({ error: 'password wymagane w body' }, { status: 400 })
  }

  if (!allowStepUpAttempt(session)) {
    return NextResponse.json({ error: 'Za dużo prób. Spróbuj później.' }, { status: 429 })
  }

  const adminUser = await prisma.user.findUnique({
    where: { id: parseInt(session.user.id) },
    select: { passwordHash: true },
  })
  if (!adminUser || !(await bcrypt.compare(body.password, adminUser.passwordHash))) {
    return NextResponse.json({ error: 'Nieprawidłowe hasło' }, { status: 403 })
  }

  const today = new Date().toISOString().slice(0, 10)

  // Delete today's rotation so the next shop load regenerates it fresh
  await prisma.dailyShopState.deleteMany({ where: { date: today } })

  return NextResponse.json({ success: true })
}
