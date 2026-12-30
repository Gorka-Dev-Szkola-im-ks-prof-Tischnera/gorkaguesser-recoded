import { NextResponse } from 'next/server'
import type { z } from 'zod'
import { requireAdmin } from '@/lib/adminAuth'
import { requireSameOrigin } from '@/lib/originCheck'
import { adminCoins, type CoinResult } from '@/lib/gorkaCoin'

/**
 * What the writes of /api/admin/coins share (not a route: only route.ts files
 * are served): an admin, a request from this site, a body that makes sense, and
 * the whole tab (AdminCoins in lib/apiTypes.ts) as the answer, so the panel
 * never has to guess what else moved.
 */
export async function changeCoins<Body>(
  request: Request,
  schema: z.ZodType<Body>,
  change: (adminId: number, body: Body) => Promise<CoinResult>,
): Promise<NextResponse> {
  const wrongOrigin = requireSameOrigin(request)
  if (wrongOrigin) return wrongOrigin
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })

  const body = schema.safeParse(await request.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: body.error.issues[0]?.message ?? 'Nieprawidłowe dane.' }, { status: 400 })

  try {
    const result = await change(parseInt(session.user.id), body.data)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(await adminCoins())
  } catch (err) {
    // The message only: the error of a refused row can quote the row, contact included.
    console.error('[admin coins]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
