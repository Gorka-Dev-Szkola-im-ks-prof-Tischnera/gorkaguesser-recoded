import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { displayStreak } from '@/lib/streak'
import { accountAgeDays } from '@/lib/accountAge'
import { bundleItemsWhere, getBundle, quoteBundle, resolveBundle } from '@/lib/shopBundles'

export const dynamic = 'force-dynamic'

/*
 * POST /api/shop/bundle  { bundleId: string }
 *
 * Buy the items of a bundle (lib/shopBundles.ts) the player does not own yet,
 * at the bundle discount. Everything is decided here: which items are missing,
 * and the price (coins and gems, from the items' base prices). The client only
 * names the bundle.
 *
 * Atomic: one transaction charges both currencies with a conditional update
 * (balance >= price, so parallel purchases cannot spend the same coins twice)
 * and creates one UserInventory row per missing item. If any of those items
 * was bought in the meantime, its insert hits the (userId, itemId) unique key,
 * the whole transaction rolls back, and the player gets a 409 to retry with a
 * fresh price.
 *
 * 200 { success: true, bundleId, itemIds, price: { coins, gems }, discountPercent }
 * 400 bad body · 401 signed out · 403 banned or requirements · 404 unknown or
 * incomplete bundle · 409 nothing left to buy, or a race · 402 not enough.
 */

const schema = z.object({ bundleId: z.string().min(1).max(40) })

class BundleError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

  const bundle = getBundle(parsed.data.bundleId)
  if (!bundle) return NextResponse.json({ error: 'Nie ma takiego zestawu' }, { status: 404 })

  const userId = parseInt(session.user.id)

  try {
    const [candidates, user] = await Promise.all([
      prisma.shopItem.findMany({ where: bundleItemsWhere([bundle]) }),
      prisma.user.findUnique({ where: { id: userId } }),
    ])
    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (user.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })

    const items = resolveBundle(bundle, candidates)
    if (!items) return NextResponse.json({ error: 'Ten zestaw jest chwilowo niedostępny' }, { status: 404 })

    const owned = await prisma.userInventory.findMany({
      where: { userId, itemId: { in: items.map((i) => i.id) } },
      select: { itemId: true },
    })
    const quote = quoteBundle(items, new Set(owned.map((o) => o.itemId)))
    if (quote.missingIds.length === 0) {
      return NextResponse.json({ error: 'Masz już wszystko z tego zestawu' }, { status: 409 })
    }

    // The same requirement gates /api/shop/buy checks, for each item bought.
    const missing = items.filter((i) => quote.missingIds.includes(i.id))
    const streak = displayStreak(user)
    const age = accountAgeDays(user.createdAt)
    for (const item of missing) {
      const locked =
        user.level < item.requiredLevel ||
        user.gamesPlayed < item.requiredGamesPlayed ||
        user.totalScore < item.requiredTotalScore ||
        streak < item.requiredDailyStreak ||
        age < item.requiredAccountAgeDays
      if (locked) {
        return NextResponse.json({ error: `Nie spełniasz wymagań przedmiotu: ${item.name}` }, { status: 403 })
      }
      if (item.requiresItemId && !quote.missingIds.includes(item.requiresItemId)) {
        const dep = await prisma.userInventory.findUnique({
          where: { userId_itemId: { userId, itemId: item.requiresItemId } },
          select: { id: true },
        })
        if (!dep) return NextResponse.json({ error: `Najpierw odblokuj przedmiot wymagany przez: ${item.name}` }, { status: 403 })
      }
    }

    const { coins, gems } = quote.price
    if (user.coins < coins) return NextResponse.json({ error: 'Za mało monet' }, { status: 402 })
    if (user.gems < gems) return NextResponse.json({ error: 'Za mało gemów' }, { status: 402 })

    await prisma.$transaction(async (tx) => {
      const charged = await tx.user.updateMany({
        where: { id: userId, isBanned: false, coins: { gte: coins }, gems: { gte: gems } },
        data: { coins: { decrement: coins }, gems: { decrement: gems } },
      })
      if (charged.count === 0) throw new BundleError(402, 'Niewystarczające środki')
      for (const itemId of quote.missingIds) {
        await tx.userInventory.create({ data: { userId, itemId } })
      }
      await tx.wishlistItem.deleteMany({ where: { userId, itemId: { in: quote.missingIds } } })
    })

    return NextResponse.json({
      success: true,
      bundleId: bundle.id,
      itemIds: quote.missingIds,
      price: quote.price,
      discountPercent: quote.discountPercent,
    })
  } catch (err) {
    if (err instanceof BundleError) return NextResponse.json({ error: err.message }, { status: err.status })
    if ((err as { code?: string } | null)?.code === 'P2002') {
      return NextResponse.json({ error: 'Część zestawu już masz. Odśwież sklep i spróbuj ponownie.' }, { status: 409 })
    }
    console.error('[shop bundle]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
