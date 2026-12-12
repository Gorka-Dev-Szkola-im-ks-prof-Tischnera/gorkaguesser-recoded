import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAdmin, verifyStepUp } from '@/lib/adminAuth'
import { STEP_UP_PHRASES } from '@/features/admin/stepUpPhrases'

/* Step-up (lib/adminAuth.ts verifyStepUp): { password } for an account that
   has one, { phrase } after a fresh GorkaAPI login for one that does not. */
export async function POST(request: NextRequest) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const raw: unknown = await request.json().catch(() => ({}))
  const body = raw && typeof raw === 'object' ? (raw as { password?: unknown; phrase?: unknown }) : {}
  const refused = await verifyStepUp(session, body, STEP_UP_PHRASES.shopReset)
  if (refused) return refused

  const today = new Date().toISOString().slice(0, 10)

  // Delete today's rotation so the next shop load regenerates it fresh
  await prisma.dailyShopState.deleteMany({ where: { date: today } })

  return NextResponse.json({ success: true })
}
