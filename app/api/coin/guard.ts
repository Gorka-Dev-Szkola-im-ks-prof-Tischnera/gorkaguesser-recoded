import { NextResponse } from 'next/server'
import type { z } from 'zod'
import { auth } from '@/lib/auth'
import { requireSameOrigin } from '@/lib/originCheck'
import { checkRateLimit, createRateLimitStore } from '@/lib/rateLimit'
import { coinBalance, type CoinResult } from '@/lib/gorkaCoin'

/**
 * What the writes of /api/coin/* share (not a route: only route.ts files are
 * served): the request comes from this site and from somebody who is signed
 * in, not too often, with a body that makes sense, and the answer is the new
 * state (CoinBalance in lib/apiTypes.ts) or the reason in Polish.
 */

// Every write locks the one row with the pools (lib/gorkaCoin.ts), so a script
// must not keep it busy. Somebody who fixes a typo in their contact never gets here.
const attempts = createRateLimitStore()
const ATTEMPTS = 30
const ATTEMPTS_WINDOW_MS = 10 * 60_000

export async function changeCoin<Body>(
  request: Request,
  schema: z.ZodType<Body>,
  change: (userId: number, body: Body) => Promise<CoinResult>,
): Promise<NextResponse> {
  const wrongOrigin = requireSameOrigin(request)
  if (wrongOrigin) return wrongOrigin
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Zaloguj się, żeby zamówić monetę.' }, { status: 401 })
  const userId = parseInt(session.user.id)

  const body = schema.safeParse(await request.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: body.error.issues[0]?.message ?? 'Nieprawidłowe dane.' }, { status: 400 })
  if (!checkRateLimit(attempts, String(userId), ATTEMPTS, ATTEMPTS_WINDOW_MS)) {
    return NextResponse.json({ error: 'Zwolnij trochę, spróbuj za kilka minut.' }, { status: 429 })
  }

  try {
    const result = await change(userId, body.data)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(await coinBalance(userId))
  } catch (err) {
    // The message only: the error of a refused row can quote the row, contact included.
    console.error('[coin]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
