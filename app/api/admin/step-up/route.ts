import { NextResponse } from 'next/server'
import { requireAdmin, stepUpStatus } from '@/lib/adminAuth'

export const dynamic = 'force-dynamic'

/**
 * GET /api/admin/step-up: which confirmation this admin's irreversible
 * actions ask for. `{ method: 'password' }`, or for an account with no
 * password `{ method: 'gorkaapi', freshUntil }`, where freshUntil (epoch ms)
 * is when the current GorkaAPI login stops counting, or null when it already
 * has and a new login is needed. Read by features/admin/StepUpField.tsx.
 */
export async function GET() {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  return NextResponse.json(await stepUpStatus(session), { headers: { 'Cache-Control': 'no-store' } })
}
