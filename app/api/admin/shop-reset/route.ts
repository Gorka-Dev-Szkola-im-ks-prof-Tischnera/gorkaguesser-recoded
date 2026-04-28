import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/adminAuth'

export async function POST() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const today = new Date().toISOString().slice(0, 10)

  // Delete today's rotation so the next shop load regenerates it fresh
  await prisma.dailyShopState.deleteMany({ where: { date: today } })

  return NextResponse.json({ success: true })
}
