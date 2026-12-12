import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { CHAT_STICKERS_LIVE, STICKER_CATEGORY, isChatStickerId } from '@/lib/chatStickers'

/**
 * GET /api/profile/stickers: the chat stickers this player owns, for the
 * versus chat's sticker picker.
 *
 * Returns { live, owned: stickerId[] }. The art and labels are in
 * lib/chatStickers.ts, which the client imports. The socket server checks
 * ownership again on every sticker it is sent (lib/socket/chat.ts), so this
 * list only decides what the picker offers.
 */

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await auth()
  const userId = Number.parseInt(session?.user?.id ?? '', 10)
  if (!Number.isInteger(userId) || userId <= 0) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!CHAT_STICKERS_LIVE) return NextResponse.json({ live: false, owned: [] })

  const rows = await prisma.userInventory.findMany({
    where: { userId, quantity: { gt: 0 }, item: { category: STICKER_CATEGORY, stickerId: { not: null } } },
    select: { item: { select: { stickerId: true } } },
  })
  const owned = Array.from(new Set(rows.map((r) => r.item.stickerId).filter(isChatStickerId)))
  return NextResponse.json({ live: true, owned }, { headers: { 'Cache-Control': 'private, no-store' } })
}
