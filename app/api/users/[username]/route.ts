import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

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
      level: true,
      avatarUrl: true,
      bannerUrl: true,
      bio: true,
      instagram: true,
      discord: true,
      totalScore: true,
      gamesPlayed: true,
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
      inventory: {
        where: { item: { isActive: true } },
        include: { item: { select: { id: true, name: true, icon: true, imageUrl: true, category: true } } },
        orderBy: { purchasedAt: 'desc' },
      },
      wishlist: {
        include: {
          item: { select: { id: true, name: true, icon: true, imageUrl: true, price: true, currency: true, isActive: true } },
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

  // Mark which wishlist items viewer already owns
  let viewerInventory: Set<number> = new Set()
  if (viewerId) {
    const owned = await prisma.userInventory.findMany({
      where: { userId: viewerId },
      select: { itemId: true },
    })
    viewerInventory = new Set(owned.map((o) => o.itemId))
  }

  const wishlist = user.wishlist
    .filter((w) => w.item.isActive)
    .map((w) => ({
      id: w.item.id,
      name: w.item.name,
      icon: w.item.icon,
      imageUrl: w.item.imageUrl,
      price: w.item.price,
      currency: w.item.currency,
      ownedByViewer: viewerInventory.has(w.item.id),
    }))

  // Resolve equipped cosmetics
  const equippedIds = [user.equippedFrameId, user.equippedThemeId, user.equippedTitleId, user.equippedFontId].filter(Boolean) as number[]
  const equippedItems = equippedIds.length
    ? await prisma.shopItem.findMany({ where: { id: { in: equippedIds } }, select: { id: true, name: true, icon: true, imageUrl: true, category: true, particleColor: true, particleImageUrl: true, titleEffect: true, frameEffect: true } })
    : []
  const equippedMap = new Map(equippedItems.map((i) => [i.id, i]))

  const ownedCosmetics = user.inventory
    .filter((inv) => ['avatar_frame', 'profile_theme', 'title', 'cosmetic'].includes(inv.item.category))
    .map((inv) => ({ id: inv.item.id, name: inv.item.name, icon: inv.item.icon, imageUrl: inv.item.imageUrl, category: inv.item.category, isEquipped: inv.isEquipped }))

  return NextResponse.json({
    id: user.id,
    username: user.username,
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
