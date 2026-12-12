import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { buildShopListing } from '@/lib/shopListing'

export const dynamic = 'force-dynamic'

/* GET /api/shop: the catalogue plus today's shelf, for guests and players.
   The listing and its response shape are documented in lib/shopListing.ts. */
export async function GET() {
  const session = await auth()
  // Guests may browse the catalogue (read-only); purchase/equip stays gated.
  const userId = session ? parseInt(session.user.id) : null

  try {
    const listing = await buildShopListing(userId)
    if (!listing) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json(listing)
  } catch (err) {
    console.error('[shop GET]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
