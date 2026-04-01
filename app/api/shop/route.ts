import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

const DAILY_ROTATION_CAP = 6

function todayString() {
  return new Date().toISOString().slice(0, 10)
}

function nextMidnight() {
  const d = new Date()
  d.setUTCHours(24, 0, 0, 0)
  return d.toISOString()
}

// permanentIds always get a guaranteed slot; rotatableIds fill remaining slots up to cap
async function getOrCreateDailyState(permanentIds: number[], rotatableIds: number[]) {
  const today = todayString()
  const existing = await prisma.dailyShopState.findUnique({ where: { date: today } })
  if (existing) return existing

  // Permanent items always included; DAILY_ROTATION_CAP random items added on top
  const shuffled = [...rotatableIds].sort(() => Math.random() - 0.5)
  const rotatedInIds = [...permanentIds, ...shuffled.slice(0, DAILY_ROTATION_CAP)]

  const saleCount = Math.min(rotatedInIds.length, Math.floor(Math.random() * 3) + 2)
  const saleItemIds = [...rotatedInIds].sort(() => Math.random() - 0.5).slice(0, saleCount)

  return prisma.dailyShopState.create({
    data: {
      date: today,
      rotatedInIds: JSON.stringify(rotatedInIds),
      saleItemIds: JSON.stringify(saleItemIds),
    },
  })
}

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const userId = parseInt(session.user.id)
    const todayStart = new Date(todayString() + 'T00:00:00.000Z')
    const now = new Date()

    const [allItems, ownedRows, claimedToday] = await Promise.all([
      prisma.shopItem.findMany({ where: { isActive: true }, orderBy: { category: 'asc' } }),
      prisma.userInventory.findMany({ where: { userId }, select: { itemId: true, quantity: true, isEquipped: true } }),
      prisma.dailyFreeClaim.findMany({
        where: { userId, claimedAt: { gte: todayStart } },
        select: { itemId: true },
      }),
    ])

    // Items excluded from the rotation pool (handled separately)
    const isSpecial = (i: typeof allItems[number]) => i.isDailyFree || i.isLimitedEdition

    // Permanent items always get a slot; non-permanent fill the rest
    const permanentIds = allItems.filter((i) => i.isPermanent && !isSpecial(i)).map((i) => i.id)
    const rotatableIds = allItems.filter((i) => !i.isPermanent && !isSpecial(i)).map((i) => i.id)

    const dailyState = await getOrCreateDailyState(permanentIds, rotatableIds)
    const rotationPoolIds: number[] = JSON.parse(dailyState.rotatedInIds)
    const saleItemIds: number[] = JSON.parse(dailyState.saleItemIds)

    const ownedMap = new Map(ownedRows.map((r) => [r.itemId, r]))
    const claimedSet = new Set(claimedToday.map((c) => c.itemId))

    const today = todayString()
    const salePercentMap = new Map(
      saleItemIds.map((id) => {
        const hash = ((id * 17 + parseInt(today.replace(/-/g, ''))) % 16)
        return [id, 15 + hash] // 15–30%
      })
    )

    const items = allItems
      .filter((item) => {
        // Omit expired limited edition items entirely
        if (item.isLimitedEdition && item.limitedUntil && item.limitedUntil <= now) return false
        return true
      })
      .map((item) => {
        const inv = ownedMap.get(item.id)
        const isDailySaleItem = saleItemIds.includes(item.id)
        const dailySalePercent = isDailySaleItem ? (salePercentMap.get(item.id) ?? 15) : 0
        const adminSaleActive = item.onSale && (!item.saleEndsAt || new Date(item.saleEndsAt) > now)
        const effectiveSalePercent = Math.max(adminSaleActive ? item.salePercent : 0, dailySalePercent)

        // inRotation: daily-free and active limited-edition are always available;
        // everything else must be in today's rotation pool
        const inRotation =
          item.isDailyFree ||
          (item.isLimitedEdition && (!item.limitedUntil || item.limitedUntil > now)) ||
          rotationPoolIds.includes(item.id)

        return {
          id: item.id,
          name: item.name,
          description: item.description,
          icon: item.icon,
          imageUrl: item.imageUrl,
          category: item.category,
          itemType: item.itemType,
          rarity: item.rarity,
          isPermanent: item.isPermanent,
          isLimitedEdition: item.isLimitedEdition,
          limitedUntil: item.limitedUntil?.toISOString() ?? null,
          price: item.price,
          currency: item.currency,
          onSale: effectiveSalePercent > 0,
          salePercent: effectiveSalePercent,
          originalPrice: effectiveSalePercent > 0 ? item.price : null,
          saleEndsAt: item.saleEndsAt,
          stock: item.stock,
          isDailyFree: item.isDailyFree,
          requiresItemId: item.requiresItemId,
          particleColor: item.particleColor,
          particleImageUrl: item.particleImageUrl,
          titleEffect: item.titleEffect,
          inRotation,
          owned: !!inv,
          quantity: inv?.quantity ?? 0,
          isEquipped: inv?.isEquipped ?? false,
          dailyFreeClaimed: claimedSet.has(item.id),
        }
      })

    return NextResponse.json({ items, resetAt: nextMidnight() })
  } catch (err) {
    console.error('[shop GET]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
