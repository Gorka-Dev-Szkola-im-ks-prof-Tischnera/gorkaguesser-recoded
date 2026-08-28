import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { STREAK_SELECT, displayStreak } from '@/lib/streak'

export const dynamic = 'force-dynamic'

function fisherYates<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function todayString() {
  return new Date().toISOString().slice(0, 10)
}

function nextMidnight() {
  const d = new Date()
  d.setUTCHours(24, 0, 0, 0)
  return d.toISOString()
}

// Permanent items always shown; 40% of each non-permanent category rotates daily
async function getOrCreateDailyState(permanentIds: number[], rotatableItems: Array<{ id: number; category: string }>) {
  const today = todayString()
  const existing = await prisma.dailyShopState.findUnique({ where: { date: today } })
  if (existing) return existing

  // Group by category, take 40% from each (min 1 per category)
  const byCategory = new Map<string, number[]>()
  for (const item of rotatableItems) {
    const list = byCategory.get(item.category) ?? []
    list.push(item.id)
    byCategory.set(item.category, list)
  }

  const rotatedInIds = [...permanentIds]
  for (const ids of byCategory.values()) {
    const shuffled = fisherYates(ids)
    const count = Math.max(1, Math.round(shuffled.length * 0.4))
    rotatedInIds.push(...shuffled.slice(0, count))
  }

  // Sale: 10–25% of rotated items
  const saleRatio = 0.10 + Math.random() * 0.15
  const saleCount = Math.max(0, Math.round(rotatedInIds.length * saleRatio))
  const saleItemIds = fisherYates(rotatedInIds).slice(0, saleCount)

  const now = new Date()
  const [state] = await Promise.all([
    prisma.dailyShopState.create({
      data: {
        date: today,
        rotatedInIds: JSON.stringify(rotatedInIds),
        saleItemIds: JSON.stringify(saleItemIds),
      },
    }),
    prisma.shopItem.updateMany({ where: { id: { in: rotatedInIds } }, data: { lastRotatedAt: now } }),
    saleItemIds.length > 0
      ? prisma.shopItem.updateMany({ where: { id: { in: saleItemIds } }, data: { lastSaleAt: now } })
      : Promise.resolve(),
  ])
  return state
}

export async function GET() {
  const session = await auth()
  // Guests may browse the catalogue (read-only); purchase/equip stays gated.
  const userId = session ? parseInt(session.user.id) : null

  try {
    const todayStart = new Date(todayString() + 'T00:00:00.000Z')
    const now = new Date()

    const [allItems, ownedRows, claimedToday, dbUser] = await Promise.all([
      prisma.shopItem.findMany({ where: { isActive: true }, orderBy: { category: 'asc' } }),
      userId
        ? prisma.userInventory.findMany({ where: { userId }, select: { itemId: true, quantity: true, isEquipped: true } })
        : Promise.resolve([] as { itemId: number; quantity: number; isEquipped: boolean }[]),
      userId
        ? prisma.dailyFreeClaim.findMany({ where: { userId, claimedAt: { gte: todayStart } }, select: { itemId: true } })
        : Promise.resolve([] as { itemId: number }[]),
      userId
        ? prisma.user.findUnique({ where: { id: userId }, select: { level: true, gamesPlayed: true, totalScore: true, ...STREAK_SELECT, createdAt: true } })
        : Promise.resolve(null),
    ])
    if (userId && !dbUser) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    const user = dbUser ?? { level: 0, gamesPlayed: 0, totalScore: 0, dailyStreak: 0, streakLastDay: null, streakBest: 0, createdAt: new Date() }
    // See the note in /api/shop/buy — gates read the displayed streak, not the
    // stored one, so the listing and the purchase agree.
    const liveStreak = displayStreak(user)
    const accountAgeDays = Math.floor((Date.now() - user.createdAt.getTime()) / 86_400_000)

    // Items excluded from the rotation pool (handled separately)
    const isSpecial = (i: typeof allItems[number]) => i.isDailyFree || i.isLimitedEdition

    // Permanent items always get a slot; non-permanent fill the rest
    const permanentIds = allItems.filter((i) => i.isPermanent && !isSpecial(i)).map((i) => i.id)
    const rotatableItems = allItems.filter((i) => !i.isPermanent && !isSpecial(i)).map((i) => ({ id: i.id, category: i.category }))

    const dailyState = await getOrCreateDailyState(permanentIds, rotatableItems)
    const rotationPoolIds: number[] = (() => { try { return JSON.parse(dailyState.rotatedInIds) } catch { return [] } })()
    const saleItemIds: number[] = (() => { try { return JSON.parse(dailyState.saleItemIds) } catch { return [] } })()

    const ownedMap = new Map(ownedRows.map((r) => [r.itemId, r]))
    const claimedSet = new Set(claimedToday.map((c) => c.itemId))

    const today = todayString()
    const dayOfMonth = new Date().getDate()
    const salePercentMap = new Map(
      saleItemIds.map((id) => {
        const hash = ((id * 17 + dayOfMonth) % 26)
        return [id, 5 + hash] // 5–30%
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
          frameEffect: item.frameEffect,
          requiredLevel: item.requiredLevel,
          requiredGamesPlayed: item.requiredGamesPlayed,
          requiredTotalScore: item.requiredTotalScore,
          requiredDailyStreak: item.requiredDailyStreak,
          requiredAccountAgeDays: item.requiredAccountAgeDays,
          lastRotatedAt: item.lastRotatedAt?.toISOString() ?? null,
          lastSaleAt: item.lastSaleAt?.toISOString() ?? null,
          isLocked: (
            user.level < item.requiredLevel ||
            user.gamesPlayed < item.requiredGamesPlayed ||
            user.totalScore < item.requiredTotalScore ||
            liveStreak < item.requiredDailyStreak ||
            accountAgeDays < item.requiredAccountAgeDays
          ),
          inRotation,
          owned: !!inv,
          quantity: inv?.quantity ?? 0,
          isEquipped: inv?.isEquipped ?? false,
          dailyFreeClaimed: claimedSet.has(item.id),
        }
      })

    return NextResponse.json({
      items,
      resetAt: nextMidnight(),
      userStats: {
        level: user.level,
        gamesPlayed: user.gamesPlayed,
        totalScore: user.totalScore,
        dailyStreak: liveStreak,
        accountAgeDays,
      },
    })
  } catch (err) {
    console.error('[shop GET]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
