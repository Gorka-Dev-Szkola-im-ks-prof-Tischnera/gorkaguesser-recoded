import { NextResponse } from 'next/server'
import { requireBot } from '@/lib/botAuth'
import { allowBotRead } from '@/lib/botRateLimit'
import { loadPlayerCard } from '@/lib/bot/playerCard'

export const dynamic = 'force-dynamic'

/**
 * One player, addressed either by their GorkaGuesser username (`?username=`) or
 * by the Discord account they linked (`?discordId=`). The second form is what
 * makes `/stats` work with no arguments.
 */
export async function GET(request: Request) {
  const denied = requireBot(request)
  if (denied) return denied
  if (!allowBotRead()) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 })

  const { searchParams } = new URL(request.url)
  const username = searchParams.get('username')?.trim()
  const discordId = searchParams.get('discordId')?.trim()

  if (!username && !discordId) {
    return NextResponse.json({ error: 'MISSING_QUERY' }, { status: 400 })
  }

  try {
    const player = await loadPlayerCard(discordId ? { discordId } : { username: username! })
    if (!player) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })

    // Player data, so never cached by anything between here and the bot.
    return NextResponse.json(player, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}
