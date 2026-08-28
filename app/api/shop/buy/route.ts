import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { displayStreak } from '@/lib/streak'

const schema = z.object({ itemId: z.number().int().positive() })

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = schema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const userId = parseInt(session.user.id)
    const { itemId } = parsed.data

    const [item, user, existingInv] = await Promise.all([
      prisma.shopItem.findUnique({ where: { id: itemId } }),
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.userInventory.findUnique({ where: { userId_itemId: { userId, itemId } } }),
    ])

    if (!item || !item.isActive) return NextResponse.json({ error: 'Przedmiot niedostępny' }, { status: 404 })
    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (user.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })

    // Requirement check
    const unmet: string[] = []
    if (item.requiredLevel > 0 && user.level < item.requiredLevel)
      unmet.push(`Poziom ${item.requiredLevel}`)
    if (item.requiredGamesPlayed > 0 && user.gamesPlayed < item.requiredGamesPlayed)
      unmet.push(`${item.requiredGamesPlayed} rozegranych gier`)
    if (item.requiredTotalScore > 0 && user.totalScore < item.requiredTotalScore)
      unmet.push(`${item.requiredTotalScore.toLocaleString()} łącznych punktów`)
    // displayStreak, not the raw column: a lapsed streak is still stored until
    // the player next plays, and it should not keep opening streak-gated items.
    if (item.requiredDailyStreak > 0 && displayStreak(user) < item.requiredDailyStreak)
      unmet.push(`Seria ${item.requiredDailyStreak} dni logowania`)
    if (unmet.length > 0)
      return NextResponse.json({ error: `Wymagania: ${unmet.join(', ')}` }, { status: 403 })

    const now = new Date()

    // Availability check — item must be in rotation, permanent, daily-free, or a valid limited edition
    const todayStr = now.toISOString().slice(0, 10)
    const dailyState = await prisma.dailyShopState.findUnique({ where: { date: todayStr } })
    const rotationIds: number[] = dailyState ? JSON.parse(dailyState.rotatedInIds) : []
    const isAvailable =
      item.isDailyFree ||
      (item.isLimitedEdition && (!item.limitedUntil || item.limitedUntil > now)) ||
      rotationIds.includes(item.id)
    if (!isAvailable) {
      return NextResponse.json({ error: 'Niedostępne — przedmiot nie jest w tej chwili w sklepie' }, { status: 422 })
    }

    // Dependency check
    if (item.requiresItemId) {
      const dep = await prisma.userInventory.findUnique({
        where: { userId_itemId: { userId, itemId: item.requiresItemId } },
      })
      if (!dep) {
        const depItem = await prisma.shopItem.findUnique({ where: { id: item.requiresItemId }, select: { name: true } })
        return NextResponse.json({ error: `Najpierw odblokuj: ${depItem?.name ?? 'wymagany przedmiot'}` }, { status: 403 })
      }
    }

    const isConsumable = item.itemType === 'consumable' || item.category === 'boost'

    // For non-consumables: block duplicate purchase
    if (!isConsumable && existingInv) {
      return NextResponse.json({ error: 'Już posiadasz ten przedmiot' }, { status: 409 })
    }

    const adminSaleActive = item.onSale && (!item.saleEndsAt || new Date(item.saleEndsAt) > now)
    const saleItemIds: number[] = dailyState ? (() => { try { return JSON.parse(dailyState.saleItemIds) } catch { return [] } })() : []
    const dayOfMonth = now.getDate()
    const dailySalePercent = saleItemIds.includes(itemId) ? (5 + ((itemId * 17 + dayOfMonth) % 26)) : 0
    const effectiveSalePercent = Math.max(adminSaleActive ? item.salePercent : 0, dailySalePercent)
    const effectivePrice = effectiveSalePercent > 0 ? Math.round(item.price * (1 - effectiveSalePercent / 100)) : item.price

    const deductField = item.currency === 'coins' ? 'coins' : 'gems'
    const userBalance = item.currency === 'coins' ? user.coins : user.gems
    if (userBalance < effectivePrice) {
      return NextResponse.json({ error: item.currency === 'coins' ? 'Za mało monet' : 'Za mało gemów' }, { status: 402 })
    }

    if (isConsumable && existingInv) {
      const updated = await prisma.$transaction(async (tx) => {
        const u = await tx.user.updateMany({
          where: { id: userId, [deductField]: { gte: effectivePrice } },
          data: { [deductField]: { decrement: effectivePrice } },
        })
        if (u.count === 0) throw new Error('insufficient_balance')
        await tx.userInventory.update({ where: { userId_itemId: { userId, itemId } }, data: { quantity: { increment: 1 } } })
        await tx.wishlistItem.deleteMany({ where: { userId, itemId } })
        return true
      })
      void updated
    } else {
      const extraData = item.itemType === 'unlock' ? { bannerUnlocked: true } : {}
      await prisma.$transaction(async (tx) => {
        const u = await tx.user.updateMany({
          where: { id: userId, [deductField]: { gte: effectivePrice } },
          data: { [deductField]: { decrement: effectivePrice }, ...extraData },
        })
        if (u.count === 0) throw new Error('insufficient_balance')
        await tx.userInventory.create({ data: { userId, itemId } })
        await tx.wishlistItem.deleteMany({ where: { userId, itemId } })
      })
    }

    return NextResponse.json({ success: true, itemName: item.name })
  } catch (err) {
    if (err instanceof Error && err.message === 'insufficient_balance') {
      return NextResponse.json({ error: 'Niewystarczające środki' }, { status: 402 })
    }
    console.error('[shop buy]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
