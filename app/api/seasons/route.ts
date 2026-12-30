import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { seasonCards } from '@/lib/seasonHistory'

export const dynamic = 'force-dynamic'

/**
 * GET /api/seasons answers { seasons: SeasonCard[] } (lib/apiTypes.ts): the
 * running season and the finished ones, newest first. A season that is only
 * planned is left out. Public; a signed-in player also gets what they had in
 * each (`mine`) and which of its things they own.
 */
export async function GET() {
  try {
    const session = await auth()
    const userId = Number(session?.user?.id)
    return NextResponse.json({ seasons: await seasonCards(Number.isInteger(userId) && userId > 0 ? userId : null) })
  } catch (err) {
    console.error('[seasons]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
