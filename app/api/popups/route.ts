import { NextResponse } from 'next/server'
import { z } from 'zod'
import type { PopupsAnswer } from '@/lib/apiTypes'
import { auth } from '@/lib/auth'
import { requireSameOrigin } from '@/lib/originCheck'
import { closePopups, todayPopups } from '@/lib/popups'
import { checkRateLimit, createRateLimitStore } from '@/lib/rateLimit'

/**
 * /api/popups: the pop-ups of the day on the play screen (lib/popups.ts).
 *
 *   GET   { popups } to show now: at most three, none after they were closed today, none for a guest
 *   POST  { seen, opened?, mute? } the player closed them or left through one: done for today
 */

export const dynamic = 'force-dynamic'

const id = z.number().int().positive().max(2_147_483_647)
const closedSchema = z.object({ seen: z.array(id).max(20), opened: id.optional(), mute: z.boolean().optional() })

const closes = createRateLimitStore()

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ popups: [] } satisfies PopupsAnswer)
  try {
    return NextResponse.json({ popups: await todayPopups(Number(session.user.id)) } satisfies PopupsAnswer)
  } catch (err) {
    console.error('[popups GET]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const wrongOrigin = requireSameOrigin(request)
  if (wrongOrigin) return wrongOrigin
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Zaloguj się' }, { status: 401 })
  if (!checkRateLimit(closes, session.user.id, 30, 60_000)) {
    return NextResponse.json({ error: 'Za dużo prób, spróbuj za chwilę' }, { status: 429 })
  }

  const closed = closedSchema.safeParse(await request.json().catch(() => null))
  if (!closed.success) return NextResponse.json({ error: 'Nieprawidłowe dane' }, { status: 400 })
  try {
    await closePopups(Number(session.user.id), closed.data)
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[popups POST]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
