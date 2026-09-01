import { NextResponse } from 'next/server'
import { requireBot } from '@/lib/botAuth'
import { allowBotRead } from '@/lib/botRateLimit'
import { findLinkByToken } from '@/lib/bot/linkRequests'

export const dynamic = 'force-dynamic'

/**
 * Has the player approved this link yet?
 *
 * The bot polls this for a minute after `/link` so it can turn its own
 * ephemeral message into a confirmation rather than leaving the player
 * wondering whether the click worked. Unknown and expired tokens answer
 * identically on purpose: this must not become a way to probe which tokens
 * exist.
 */
export async function GET(request: Request) {
  const denied = requireBot(request)
  if (denied) return denied
  if (!allowBotRead()) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 })

  const token = new URL(request.url).searchParams.get('token')?.trim()
  if (!token) return NextResponse.json({ error: 'MISSING_TOKEN' }, { status: 400 })

  const noStore = { headers: { 'Cache-Control': 'no-store' } }

  try {
    const link = await findLinkByToken(token)

    if (!link) return NextResponse.json({ status: 'expired' }, noStore)
    if (link.consumedAt && link.user) {
      return NextResponse.json({ status: 'linked', username: link.user.username }, noStore)
    }
    if (link.expiresAt.getTime() < Date.now()) {
      return NextResponse.json({ status: 'expired' }, noStore)
    }

    return NextResponse.json({ status: 'pending' }, noStore)
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}
