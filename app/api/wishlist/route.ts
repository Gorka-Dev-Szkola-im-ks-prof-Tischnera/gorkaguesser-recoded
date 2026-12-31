import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { SEASON_ITEM_SELECT, loadSeasonIndex, withSeasonTag } from '@/lib/seasonItems'

/*
 * GET /api/wishlist: what the signed-in player wishes for, oldest wish first.
 *
 * A wish whose season is over stays on the list with `season.gone`, so the
 * screen can say that it cannot be had any more and offer to take it off. It
 * does not count towards the limit (app/api/wishlist/[itemId]/route.ts).
 */
export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = parseInt(session.user.id)

  const [wishlist, seasons] = await Promise.all([
    prisma.wishlistItem.findMany({
      where: { userId, item: { isActive: true } },
      include: {
        // The art fields come along so the wishlist can draw the real cosmetic
        // (frame ring, title badge, font sample, theme swatch) instead of the
        // placeholder emoji: the same <ItemArt> the backpack uses.
        item: {
          select: {
            id: true, name: true, icon: true, imageUrl: true, price: true, currency: true,
            category: true, itemType: true, rarity: true, frameEffect: true, titleEffect: true, pinEffect: true,
            nameEffect: true, stickerId: true, isActive: true, ...SEASON_ITEM_SELECT,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    }),
    loadSeasonIndex(),
  ])

  return NextResponse.json(wishlist.map((w) => withSeasonTag(w.item, seasons)))
}
