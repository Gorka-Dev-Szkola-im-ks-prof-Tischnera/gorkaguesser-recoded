import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { coinOffer } from '@/lib/gorkaCoin'

/*
 * GET /api/coin: the GorkaCoin as the shop shows it (CoinOffer in
 * lib/apiTypes.ts): what is left, what this player has towards it, and their
 * order with the contact they gave. Open to guests (proxy.ts, PUBLIC_EXACT),
 * who get the offer without anything personal.
 */
export async function GET() {
  try {
    const session = await auth()
    return NextResponse.json(await coinOffer(session?.user?.id ? parseInt(session.user.id) : null))
  } catch (err) {
    console.error('[coin]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
