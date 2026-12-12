import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { loadPlayerCards } from '@/lib/cosmetics'
import { loadBadges } from '@/lib/badgesServer'
import { friendSuggestions, loadSchoolClasses } from '@/lib/friends'
import { toFriendCard, type SuggestionEntry } from '@/lib/friendsShape'
import { checkRateLimit, createRateLimitStore } from '@/lib/rateLimit'

export const dynamic = 'force-dynamic'

/*
 * GET /api/friends/suggestions: the Sugestie tab of /znajomi. Classmates,
 * friends of friends and recent versus opponents (lib/friends.ts
 * friendSuggestions), never the caller, a friend, a pending request either
 * way or a block either way.
 */

const limiter = createRateLimitStore()

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)
  if (!checkRateLimit(limiter, String(userId), 30, 60_000)) {
    return NextResponse.json({ error: 'Zwolnij trochę' }, { status: 429 })
  }

  try {
    const picks = await friendSuggestions(userId, 20)
    const ids = picks.map((p) => p.id)
    const [cards, badges, classes] = await Promise.all([loadPlayerCards(ids), loadBadges(ids), loadSchoolClasses(ids)])
    const suggestions: SuggestionEntry[] = []
    for (const p of picks) {
      const card = toFriendCard(p.id, cards, badges, classes)
      if (card) suggestions.push({ ...card, reasons: p.reasons, mutual: p.mutual })
    }
    return NextResponse.json({ suggestions })
  } catch (err) {
    console.error('[friends suggestions]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
