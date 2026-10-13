import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { readDailyShopSnapshot } from '@/lib/shopPricing'
import { GIFT_BLOCK_BADGE, giftBlockReason } from '@/lib/gifting'

export async function GET(_req: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params
  const session = await auth()
  const viewerId = session?.user?.id ? parseInt(session.user.id) : null

  const user = await prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      displayName: true,
      avatarUrl: true,
      bannerUrl: true,
      bio: true,
      instagram: true,
      discord: true,
      totalScore: true,
      wins: true,
      // Bot-ladder rating. Public, like the rest of this payload — it is the
      // same information the ladder shows anyway.
      botElo: true,
      botPeakElo: true,
      botMatchesPlayed: true,
      botMatchesWon: true,
      createdAt: true,
      isAdmin: true,
      isModerator: true,
      equippedFrameId: true,
      equippedThemeId: true,
      equippedTitleId: true,
      equippedFontId: true,
      bannerUnlocked: true,
      bannerBlurBg: true,
      isBanned: true,
      level: true,
      gamesPlayed: true,
      dailyStreak: true,
      streakLastDay: true,
      streakBest: true,
      inventory: {
        where: { item: { isActive: true } },
        include: {
          item: {
            select: {
              id: true, name: true, icon: true, imageUrl: true, category: true,
              frameEffect: true, titleEffect: true, pinEffect: true,
            },
          },
        },
        orderBy: { purchasedAt: 'desc' },
      },
      wishlist: {
        include: {
          // Full art fields — the wishlist renders the real cosmetic, not the
          // placeholder emoji. The gate fields feed the gift rules below.
          item: true,
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  })

  if (!user) return NextResponse.json({ error: 'Nie znaleziono użytkownika' }, { status: 404 })

  // Compute friendStatus relative to viewer
  let friendStatus: 'none' | 'pending_sent' | 'pending_received' | 'friends' = 'none'
  if (viewerId && viewerId !== user.id) {
    const friendship = await prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: viewerId, addresseeId: user.id },
          { requesterId: user.id, addresseeId: viewerId },
        ],
      },
    })
    if (friendship) {
      if (friendship.status === 'accepted') {
        friendStatus = 'friends'
      } else if (friendship.requesterId === viewerId) {
        friendStatus = 'pending_sent'
      } else {
        friendStatus = 'pending_received'
      }
    }
  }

  // What the viewer owns. Informational ONLY: whether *you* have an item has
  // never had any bearing on whether you can buy one for someone else, and the
  // old code used this set to hide the gift button — the reported bug where you
  // could only gift things you did not own yourself.
  let viewerInventory: Set<number> = new Set()
  if (viewerId) {
    const owned = await prisma.userInventory.findMany({
      where: { userId: viewerId },
      select: { itemId: true },
    })
    viewerInventory = new Set(owned.map((o) => o.itemId))
  }

  // Whether a gift would actually go through is decided by the recipient and
  // the item, by the same rules POST /api/gifts enforces.
  const now = new Date()
  const ownerInventory = new Set(user.inventory.map((inv) => inv.itemId))
  const snapshot = viewerId && viewerId !== user.id ? await readDailyShopSnapshot(now) : null

  const wishlist = user.wishlist
    .filter((w) => w.item.isActive)
    .map((w) => {
      const item = w.item
      const blockReason = snapshot
        ? giftBlockReason(
            item,
            {
              isBanned: user.isBanned,
              owns: ownerInventory.has(item.id),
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
        id: item.id,
        name: item.name,
        icon: item.icon,
        imageUrl: item.imageUrl,
        price: item.price,
        currency: item.currency,
        category: item.category,
        itemType: item.itemType,
        rarity: item.rarity,
        frameEffect: item.frameEffect,
        titleEffect: item.titleEffect,
        /** The viewer happens to own one too. Shown as a note, never a block. */
        ownedByViewer: viewerInventory.has(item.id),
        giftable: snapshot ? blockReason === null : false,
        blockReason,
        blockBadge: blockReason ? GIFT_BLOCK_BADGE[blockReason] : null,
      }
    })

  // Resolve equipped cosmetics
  const equippedIds = [user.equippedFrameId, user.equippedThemeId, user.equippedTitleId, user.equippedFontId].filter(Boolean) as number[]
  const equippedItems = equippedIds.length
    ? await prisma.shopItem.findMany({ where: { id: { in: equippedIds } }, select: { id: true, name: true, icon: true, imageUrl: true, category: true, particleColor: true, particleImageUrl: true, titleEffect: true, frameEffect: true } })
    : []
  const equippedMap = new Map(equippedItems.map((i) => [i.id, i]))

  const ownedCosmetics = user.inventory
    .filter((inv) => ['avatar_frame', 'profile_theme', 'title', 'guess_pin', 'cosmetic'].includes(inv.item.category))
    .map((inv) => ({
      id: inv.item.id,
      name: inv.item.name,
      icon: inv.item.icon,
      imageUrl: inv.item.imageUrl,
      category: inv.item.category,
      // Needed to draw the cosmetic itself rather than its emoji stand-in.
      frameEffect: inv.item.frameEffect,
      titleEffect: inv.item.titleEffect,
      pinEffect: inv.item.pinEffect,
      isEquipped: inv.isEquipped,
    }))

  return NextResponse.json({
    id: user.id,
    username: user.username,
    // Selected all along but never sent, so every gift dialog and header fell
    // back to the raw @username.
    displayName: user.displayName,
    level: user.level,
    avatarUrl: user.avatarUrl,
    bannerUrl: user.bannerUrl,
    bio: user.bio,
    instagram: user.instagram,
    discord: user.discord,
    totalScore: user.totalScore,
    gamesPlayed: user.gamesPlayed,
    wins: user.wins,
    createdAt: user.createdAt,
    isAdmin: user.isAdmin,
    isModerator: user.isModerator,
    bannerUnlocked: user.bannerUnlocked,
    bannerBlurBg: user.bannerBlurBg,
    equippedFrame: user.equippedFrameId ? equippedMap.get(user.equippedFrameId) ?? null : null,
    equippedTheme: user.equippedThemeId ? equippedMap.get(user.equippedThemeId) ?? null : null,
    equippedTitle: user.equippedTitleId ? equippedMap.get(user.equippedTitleId) ?? null : null,
    equippedFont: user.equippedFontId ? equippedMap.get(user.equippedFontId) ?? null : null,
    ownedCosmetics,
    friendStatus,
    wishlist,
  })
}
