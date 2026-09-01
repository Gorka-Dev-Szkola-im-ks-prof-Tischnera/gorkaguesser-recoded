import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireBot } from '@/lib/botAuth'
import { allowBotRead } from '@/lib/botRateLimit'
import { revokeLink } from '@/lib/bot/linkRequests'

export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  discordId: z.string().regex(/^\d{15,25}$/),
})

/** Disconnect a Discord account from whatever GorkaGuesser account holds it. */
export async function POST(request: Request) {
  const denied = requireBot(request)
  if (denied) return denied
  if (!allowBotRead()) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 })

  try {
    const parsed = bodySchema.safeParse(await request.json())
    if (!parsed.success) return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })

    const result = await revokeLink(parsed.data.discordId)
    if (!result) return NextResponse.json({ error: 'NOT_LINKED' }, { status: 404 })

    return NextResponse.json(
      { ok: true, username: result.username },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}
