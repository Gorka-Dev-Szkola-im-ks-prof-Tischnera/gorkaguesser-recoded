import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { CATEGORY_TO_FIELD, EQUIPPABLE_CATEGORY_LIST, type EquippableCategory } from '@/lib/equipCategory'
import { SEASON_ITEM_SELECT, loadSeasonIndex, withSeasonTag } from '@/lib/seasonItems'

export const dynamic = 'force-dynamic'

/*
 * GET /api/shop/wardrobe: what the signed-in player owns and wears, for the
 * shop's try-on preview and the backpack on /profile.
 *
 * Read only. Behind auth (not in proxy.ts PUBLIC_EXACT, which only opens the
 * bare /api/shop). One user read with the inventory joined, and the seasons,
 * which are cached.
 *
 * "Equipped" comes from the User.equipped*Id columns, which the equip routes
 * treat as the truth, not from UserInventory.isEquipped. A thing whose season is
 * over stays here and can be worn like any other; `season.gone` marks it.
 *
 * Response:
 * {
 *   user: { id, username, displayName, avatarUrl, level, coins, gems },
 *   equipped: { avatar_frame, profile_theme, title, font, guess_pin, name_style }: number | null each,
 *   inventory: [{
 *     itemId, quantity, isEquipped, purchasedAt,
 *     item: { id, name, description, icon, imageUrl, category, itemType, rarity,
 *             frameEffect, titleEffect, pinEffect, nameEffect, stickerId, particleColor, isActive,
 *             season: { key, name, gone } | null }
 *   }]  (newest first)
 * }
 */
export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const userId = parseInt(session.user.id)
  if (!Number.isFinite(userId)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        level: true,
        coins: true,
        gems: true,
        equippedFrameId: true,
        equippedThemeId: true,
        equippedTitleId: true,
        equippedFontId: true,
        equippedPinId: true,
        equippedNameStyleId: true,
        inventory: {
          orderBy: { purchasedAt: 'desc' },
          select: {
            itemId: true,
            quantity: true,
            purchasedAt: true,
            item: {
              select: {
                id: true,
                name: true,
                description: true,
                icon: true,
                imageUrl: true,
                category: true,
                itemType: true,
                rarity: true,
                frameEffect: true,
                titleEffect: true,
                pinEffect: true,
                nameEffect: true,
                stickerId: true,
                particleColor: true,
                isActive: true,
                ...SEASON_ITEM_SELECT,
              },
            },
          },
        },
      },
    })
    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    const seasons = await loadSeasonIndex()

    const equipped = Object.fromEntries(
      EQUIPPABLE_CATEGORY_LIST.map((category) => [category, user[CATEGORY_TO_FIELD[category]] ?? null]),
    ) as Record<EquippableCategory, number | null>

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        level: user.level,
        coins: user.coins,
        gems: user.gems,
      },
      equipped,
      inventory: user.inventory.map((inv) => ({
        itemId: inv.itemId,
        quantity: inv.quantity,
        purchasedAt: inv.purchasedAt.toISOString(),
        isEquipped: (equipped as Record<string, number | null>)[inv.item.category] === inv.itemId,
        item: withSeasonTag(inv.item, seasons),
      })),
    })
  } catch (err) {
    console.error('[shop wardrobe]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
