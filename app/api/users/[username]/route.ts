import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { loadCosmetics, NO_COSMETICS } from '@/lib/cosmetics'
import { readDailyShopSnapshot } from '@/lib/shopPricing'
import { GIFT_BLOCK_BADGE, giftBlockReason } from '@/lib/gifting'
import { loadProfileSocial } from '@/lib/profileSocial'

export async function GET(_req: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params
  // Postgres rejects a NUL byte in a text parameter, so '/api/users/%00'
  // used to surface as a 500. No real username contains a control character.
  if (!username || username.length > 64 || /[\u0000-\u001f]/.test(username)) {
    return NextResponse.json({ error: 'Nie znaleziono użytkownika' }, { status: 404 })
  }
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

  // A banned account reads exactly like a missing one (the page's metadata
  // does the same), except to the staff who may need to look at it.
  const staff = Boolean(session?.user?.isAdmin || session?.user?.isModerator)
  if (!user || (user.isBanned && !staff)) {
    return NextResponse.json({ error: 'Nie znaleziono użytkownika' }, { status: 404 })
  }

  // Badges, streak, versus and puzzle stats, class, GorkaAPI, friends in
  // common, presence, showcase, and how the viewer stands with them (blocks
  // included), in one shared loader (lib/profileSocial.ts).
  const social = await loadProfileSocial(user.id, viewerId)
  if (!social) return NextResponse.json({ error: 'Nie znaleziono użytkownika' }, { status: 404 })
  // The older field the gift rules below read: a block is no friendship.
  const friendStatus: 'none' | 'pending_sent' | 'pending_received' | 'friends' =
    social.relation === 'friends' || social.relation === 'pending_sent' || social.relation === 'pending_received'
      ? social.relation
      : 'none'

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
  // The whole look as every chip reads it (nickname style included).
  const cosmetics = (await loadCosmetics([user.id])).get(user.id) ?? NO_COSMETICS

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
    cosmetics,
    ownedCosmetics,
    friendStatus,
    wishlist,
    social,
  })
}
