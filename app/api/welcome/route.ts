import { NextResponse } from 'next/server'
import type { WelcomeAnswer } from '@/lib/apiTypes'
import { auth } from '@/lib/auth'
import { requireSameOrigin } from '@/lib/originCheck'
import { markWelcomeSeen, welcomeFor } from '@/lib/welcome'

/**
 * /api/welcome: the cards on the first visit after the big update (lib/welcome.ts).
 *
 *   GET   { welcome } or { welcome: null } for a guest, a new account and somebody who has seen them
 *   POST  the player has seen them, on every device
 */

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ welcome: null } satisfies WelcomeAnswer)
  try {
    return NextResponse.json({ welcome: await welcomeFor(Number(session.user.id)) } satisfies WelcomeAnswer)
  } catch (err) {
    // Not `null`: the screen would take that for "nothing to show". An error leaves the cards for the next visit.
    console.error('[welcome GET]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const wrongOrigin = requireSameOrigin(request)
  if (wrongOrigin) return wrongOrigin
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Zaloguj się' }, { status: 401 })
  try {
    await markWelcomeSeen(Number(session.user.id))
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[welcome POST]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
