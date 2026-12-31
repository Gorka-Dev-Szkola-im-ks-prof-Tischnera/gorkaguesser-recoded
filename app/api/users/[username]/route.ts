/**
 * GET /api/users/[username]: a profile as somebody else sees it, signed in or
 * not. What it has in common with your own, and what a visitor may not know,
 * is in lib/profileSocial.ts; this adds the collection and the wish list. The
 * shape is PublicProfileAnswer in lib/profileSocialTypes.ts.
 */
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { readDailyShopSnapshot } from '@/lib/shopPricing'
import { GIFT_BLOCK_BADGE, giftBlockReason } from '@/lib/gifting'
import { loadProfileBase, PROFILE_ITEM_SELECT, PROFILE_SELECT, toProfileItem } from '@/lib/profileSocial'
import type { PublicProfileAnswer } from '@/lib/profileSocialTypes'
import { currentSeasonSafe } from '@/lib/season'
import { loadSeasonIndex } from '@/lib/seasonItems'

/** What of the backpack a visitor sees as the collection. */
const COLLECTION = new Set(['avatar_frame', 'profile_theme', 'title', 'guess_pin', 'cosmetic'])

const notFound = () => NextResponse.json({ error: 'Nie znaleziono użytkownika' }, { status: 404 })

export async function GET(_req: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params
  // Postgres rejects a NUL byte in a text parameter, so '/api/users/%00'
  // used to surface as a 500. No real username contains a control character.
  if (!username || username.length > 64 || /[\u0000-\u001f]/.test(username)) return notFound()

  try {
    const session = await auth()
    const viewerId = session?.user?.id ? parseInt(session.user.id) : null
    // Whoever asks first in a new season starts it, levels included, so this
    // comes before the account is read.
    await currentSeasonSafe()

    const user = await prisma.user.findUnique({
      where: { username },
      select: {
        ...PROFILE_SELECT,
        isBanned: true,
        dailyStreak: true,
        streakLastDay: true,
        streakBest: true,
        inventory: {
          where: { item: { isActive: true } },
          select: { itemId: true, item: { select: PROFILE_ITEM_SELECT } },
          orderBy: { purchasedAt: 'desc' },
        },
        // Whole rows: the price and the gates feed the gift rules below.
        wishlist: { select: { item: true }, orderBy: { createdAt: 'asc' } },
      },
    })

    // A banned account reads exactly like a missing one (the page's metadata
    // does the same), except to the staff who may need to look at it.
    const staff = Boolean(session?.user?.isAdmin || session?.user?.isModerator)
    if (!user || (user.isBanned && !staff)) return notFound()

    const base = await loadProfileBase(user, viewerId)
    if (!base) return notFound()

    // What the viewer owns is a note and nothing more: having an item yourself
    // has no bearing on whether you can buy one for somebody else.
    const now = new Date()
    const [viewerInventory, snapshot, seasons] = await Promise.all([
      viewerId !== null ? prisma.userInventory.findMany({ where: { userId: viewerId }, select: { itemId: true } }) : [],
      viewerId !== null && viewerId !== user.id ? readDailyShopSnapshot(now) : null,
      loadSeasonIndex(),
    ])
    const viewerOwns = new Set(viewerInventory.map((o) => o.itemId))
    const owns = new Set(user.inventory.map((inv) => inv.itemId))
    const worn = new Set([user.equippedFrameId, user.equippedThemeId, user.equippedTitleId, user.equippedPinId])

    const { relation } = base.social
    return NextResponse.json({
      ...base,
      // The older field the gift dialog reads: a block is no friendship.
      friendStatus: relation === 'friends' || relation === 'pending_sent' || relation === 'pending_received' ? relation : 'none',
      ownedCosmetics: user.inventory
        .filter(({ item }) => COLLECTION.has(item.category))
        .map(({ item }) => ({ ...toProfileItem(item, seasons), isEquipped: worn.has(item.id) })),
      wishlist: user.wishlist
        .filter(({ item }) => item.isActive)
        .map(({ item }) => {
          // Whether a gift would actually go through is decided by the recipient
          // and the item, by the same rules POST /api/gifts enforces.
          const blockReason = snapshot
            ? giftBlockReason(
                item,
                {
                  isBanned: user.isBanned,
                  owns: owns.has(item.id),
                  // It is on the wishlist we are reading, by definition.
                  wishlisted: true,
                  level: user.level,
                  gamesPlayed: user.gamesPlayed,
                  totalScore: user.totalScore,
                  dailyStreak: user.dailyStreak,
                  streakLastDay: user.streakLastDay,
                  streakBest: user.streakBest,
                  createdAt: user.createdAt,
                },
                snapshot,
                now,
              )
            : null
          return {
            ...toProfileItem(item, seasons),
            price: item.price,
            currency: item.currency,
            itemType: item.itemType,
            ownedByViewer: viewerOwns.has(item.id),
            giftable: snapshot !== null && blockReason === null,
            blockReason,
            blockBadge: blockReason ? GIFT_BLOCK_BADGE[blockReason] : null,
          }
        }),
    } satisfies PublicProfileAnswer)
  } catch (err) {
    console.error('[public profile]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
