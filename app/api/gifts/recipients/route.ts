import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { loadCosmetics, NO_COSMETICS } from '@/lib/cosmetics'
import { getFriendIds, MAX_FRIENDS_IN_QUERY } from '@/lib/friends'
import { effectiveItemPrice, effectiveSalePercent, readDailyShopSnapshot } from '@/lib/shopPricing'
import { GIFT_BLOCK_BADGE, giftBlockReason, unmetRequirements } from '@/lib/gifting'
import { presenceFor } from '@/lib/socket/presenceStore'

export const dynamic = 'force-dynamic'

const itemParam = z.coerce.number().pipe(z.int32().positive())

/**
 * Who this player can send `itemId` to.
 *
 * Feeds the recipient picker, so it answers the whole question in one request:
 * the friend list, today's price, and for each friend whether the gift would go
 * through and, if not, why. The reasons come from `lib/gifting.ts`, the same
 * module `POST /api/gifts` enforces, so the picker can never offer a friend the
 * API would then refuse.
 */
export async function GET(req: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)

  const parsed = itemParam.safeParse(new URL(req.url).searchParams.get('itemId'))
  if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  const itemId = parsed.data

  const now = new Date()
  const [item, friendIds, snapshot] = await Promise.all([
    prisma.shopItem.findUnique({ where: { id: itemId } }),
    getFriendIds(userId),
    readDailyShopSnapshot(now),
  ])

  if (!item || !item.isActive) {
    return NextResponse.json({ error: 'Przedmiot nie istnieje' }, { status: 404 })
  }

  if (friendIds.length === 0) {
    return NextResponse.json({ recipients: [], price: effectiveItemPrice(item, snapshot, now), currency: item.currency, salePercent: effectiveSalePercent(item, snapshot, now) })
  }

  // Bounded by MAX_FRIENDS_IN_QUERY upstream: see lib/friends.ts on why an
  // unbounded IN (...) is a hazard on this box.
  const ids = friendIds.slice(0, MAX_FRIENDS_IN_QUERY)

  const [friends, inventories, wishlists] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: ids } },
      select: {
        id: true, username: true, displayName: true, avatarUrl: true, level: true,
        isBanned: true, gamesPlayed: true, totalScore: true,
        createdAt: true, dailyStreak: true, streakLastDay: true, streakBest: true,
      },
    }),
    prisma.userInventory.findMany({ where: { itemId, userId: { in: ids } }, select: { userId: true } }),
    prisma.wishlistItem.findMany({ where: { itemId, userId: { in: ids } }, select: { userId: true } }),
  ])

  // Each friend's frame, nickname style and tag for the picker (one query).
  const looks = await loadCosmetics(friends.map((f) => f.id))
  // Online as the realtime server shows them to this player: "Pokazuj, że
  // jestem online" off and blocks read offline (lib/socket/presenceStore.ts).
  const presence = presenceFor(userId, friends.map((f) => f.id))
  const ownerIds = new Set(inventories.map((r) => r.userId))
  const wisherIds = new Set(wishlists.map((r) => r.userId))

  const recipients = friends
    .map((f) => {
      const state = {
        isBanned: f.isBanned,
        owns: ownerIds.has(f.id),
        wishlisted: wisherIds.has(f.id),
        level: f.level,
        gamesPlayed: f.gamesPlayed,
        totalScore: f.totalScore,
        dailyStreak: f.dailyStreak,
        streakLastDay: f.streakLastDay,
        streakBest: f.streakBest,
        createdAt: f.createdAt,
      }
      const reason = giftBlockReason(item, state, snapshot, now)
      return {
        id: f.id,
        username: f.username,
        displayName: f.displayName || f.username,
        avatarUrl: f.avatarUrl,
        cosmetics: looks.get(f.id) ?? NO_COSMETICS,
        level: f.level,
        isOnline: (presence.get(f.id)?.status ?? 'offline') !== 'offline',
        wishlisted: state.wishlisted,
        owns: state.owns,
        giftable: reason === null,
        blockReason: reason,
        blockBadge: reason ? GIFT_BLOCK_BADGE[reason] : null,
        // Only worth computing for the locked case; the picker shows it as a
        // tooltip so the sender knows what the friend still has to do.
        missing: reason === 'locked' ? unmetRequirements(item, state, now) : [],
      }
    })
    // Friends who want it first, then everyone else it would work for, then the
    // blocked ones: the picker reads top to bottom.
    .sort((a, b) =>
      Number(b.wishlisted) - Number(a.wishlisted) ||
      Number(b.giftable) - Number(a.giftable) ||
      Number(b.isOnline) - Number(a.isOnline) ||
      a.displayName.localeCompare(b.displayName, 'pl'),
    )

  return NextResponse.json({
    recipients,
    price: effectiveItemPrice(item, snapshot, now),
    currency: item.currency,
    salePercent: effectiveSalePercent(item, snapshot, now),
  })
}
