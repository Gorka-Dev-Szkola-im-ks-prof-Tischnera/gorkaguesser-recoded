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

async function getOrCreateDailyState(rotatableIds: number[]) {
  const today = todayString()
  const existing = await prisma.dailyShopState.findUnique({ where: { date: today } })
  if (existing) return existing

  // Cap rotation at DAILY_ROTATION_CAP items
  const shuffled = [...rotatableIds].sort(() => Math.random() - 0.5)
  const rotatedInIds = shuffled.slice(0, Math.min(DAILY_ROTATION_CAP, shuffled.length))

  const saleCount = Math.min(rotatedInIds.length, Math.floor(Math.random() * 3) + 3)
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

    // Only non-permanent, non-limitedEdition, non-dailyFree items go into the rotating pool
    const rotatableIds = allItems
      .filter((i) => !i.isPermanent && !i.isLimitedEdition && !i.isDailyFree)
      .map((i) => i.id)

    const dailyState = await getOrCreateDailyState(rotatableIds)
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
        // Expired limited edition items are omitted entirely
        if (item.isLimitedEdition && item.limitedUntil && item.limitedUntil <= now) return false
        return true
      })
      .map((item) => {
        const inv = ownedMap.get(item.id)
        const isDailySaleItem = saleItemIds.includes(item.id)
        const dailySalePercent = isDailySaleItem ? (salePercentMap.get(item.id) ?? 15) : 0
        const adminSaleActive = item.onSale && (!item.saleEndsAt || new Date(item.saleEndsAt) > now)
        const effectiveSalePercent = Math.max(adminSaleActive ? item.salePercent : 0, dailySalePercent)

        // Determine if item is currently available
        const inRotation =
          item.isPermanent ||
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
