import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'
import { checkRateLimit, createRateLimitStore } from '@/lib/rateLimit'
import { effectiveItemPrice, effectiveSalePercent, readDailyShopSnapshot } from '@/lib/shopPricing'
import { spend, type Balance } from '@/lib/spend'
import { grantsBannerUnlock } from '@/lib/unlocks'
import {
  GIFT_BLOCK_MESSAGE,
  giftBlockReason,
  isConsumableItem,
  type GiftBlockReason,
} from '@/lib/gifting'

const schema = z.object({
  receiverId: z.int32().positive(),
  itemId: z.int32().positive(),
})

/** Every refusal reason maps to the status the client branches on. */
const BLOCK_STATUS: Record<GiftBlockReason, number> = {
  inactive: 404,
  retired: 409,
  daily_free: 409,
  self: 400,
  not_friend: 403,
  banned: 403,
  owns: 409,
  unavailable: 422,
  locked: 403,
}

// Generous enough that nobody buying presents for their whole friends list ever
// sees it, tight enough that a script cannot drain an account in a loop.
const giftLimiter = createRateLimitStore()
const GIFT_LIMIT = 12
const GIFT_WINDOW_MS = 5 * 60 * 1000

function refuse(reason: GiftBlockReason, detail?: string) {
  return NextResponse.json(
    { error: detail ?? GIFT_BLOCK_MESSAGE[reason], reason },
    { status: BLOCK_STATUS[reason] },
  )
}

/**
 * Buy an item for a friend.
 *
 * The sender pays today's price out of their own balance; the item lands in the
 * recipient's inventory and comes off their wishlist. `lib/gifting.ts` holds the
 * eligibility rules, including the one this route used to get backwards, where
 * the *sender's* inventory decided whether a gift was allowed.
 */
export async function POST(req: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const senderId = parseInt(session.user.id)

  const body = schema.safeParse(await req.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  const { receiverId, itemId } = body.data

  if (senderId === receiverId) return refuse('self')

  if (!checkRateLimit(giftLimiter, String(senderId), GIFT_LIMIT, GIFT_WINDOW_MS)) {
    return NextResponse.json({ error: 'Zwolnij trochę, spróbuj za chwilę' }, { status: 429 })
  }

  const now = new Date()

  const [sender, receiver, item, friendship, snapshot] = await Promise.all([
    prisma.user.findUnique({
      where: { id: senderId },
      select: { id: true, username: true, displayName: true, isBanned: true },
    }),
    prisma.user.findUnique({
      where: { id: receiverId },
      select: {
        id: true, username: true, displayName: true, avatarUrl: true, isBanned: true,
        level: true, gamesPlayed: true, totalScore: true, createdAt: true,
        dailyStreak: true, streakLastDay: true, streakBest: true,
      },
    }),
    prisma.shopItem.findUnique({ where: { id: itemId } }),
    prisma.friendship.findFirst({
      where: {
        status: 'accepted',
        OR: [
          { requesterId: senderId, addresseeId: receiverId },
          { requesterId: receiverId, addresseeId: senderId },
        ],
      },
      select: { id: true },
    }),
    readDailyShopSnapshot(now),
  ])

  if (!sender) return NextResponse.json({ error: 'Nie znaleziono nadawcy' }, { status: 404 })
  if (sender.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })
  if (!receiver) return NextResponse.json({ error: 'Odbiorca nie istnieje' }, { status: 404 })
  if (!item) return refuse('inactive')
  if (!friendship) return refuse('not_friend')

  const [receiverInv, wishlistRow] = await Promise.all([
    prisma.userInventory.findUnique({ where: { userId_itemId: { userId: receiverId, itemId } } }),
    prisma.wishlistItem.findUnique({ where: { userId_itemId: { userId: receiverId, itemId } } }),
  ])

  const blocked = giftBlockReason(
    item,
    {
      isBanned: receiver.isBanned,
      owns: !!receiverInv,
      wishlisted: !!wishlistRow,
      level: receiver.level,
      gamesPlayed: receiver.gamesPlayed,
      totalScore: receiver.totalScore,
      dailyStreak: receiver.dailyStreak,
      streakLastDay: receiver.streakLastDay,
      streakBest: receiver.streakBest,
      createdAt: receiver.createdAt,
    },
    snapshot,
    now,
  )
  if (blocked) return refuse(blocked)

  const price = effectiveItemPrice(item, snapshot, now)
  const salePercent = effectiveSalePercent(item, snapshot, now)
  const currency = item.currency === 'coins' ? 'coins' : 'gems'
  // Same courtesy the shop does for the buyer: "Odblokowanie banera" switches
  // the banner on for whoever ends up owning it, here the recipient. Only that
  // item: the other unlocks must not (lib/unlocks.ts).
  const unlockData = grantsBannerUnlock(item) ? { bannerUnlocked: true } : {}

  // The sender's balance after the charge, so the caller can settle its
  // counters without a second round trip.
  let balance: Balance
  try {
    balance = await prisma.$transaction(async (tx) => {
      // Takes the price only while the balance still covers it, so two gifts
      // racing cannot overdraw.
      const left = await spend(tx, senderId, { [currency]: price })
      if (!left) throw new Error('insufficient_balance')

      if (isConsumableItem(item)) {
        // They stack, also when two friends give the same potion at once.
        await tx.userInventory.upsert({
          where: { userId_itemId: { userId: receiverId, itemId } },
          create: { userId: receiverId, itemId },
          update: { quantity: { increment: 1 } },
        })
      } else {
        await tx.userInventory.create({ data: { userId: receiverId, itemId } })
      }

      if (Object.keys(unlockData).length > 0) {
        await tx.user.update({ where: { id: receiverId }, data: unlockData })
      }

      await tx.wishlistItem.deleteMany({ where: { userId: receiverId, itemId } })
      return left
    })
  } catch (err) {
    if (err instanceof Error && err.message === 'insufficient_balance') {
      return NextResponse.json(
        { error: currency === 'coins' ? 'Za mało monet' : 'Za mało gemów', reason: 'insufficient_balance' },
        { status: 402 },
      )
    }
    // Somebody else gave them the same thing at this very moment: the (userId,
    // itemId) key let one gift through and rolled the other back, charge included.
    if ((err as { code?: string } | null)?.code === 'P2002') return refuse('owns')
    console.error('[gifts POST]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }

  const senderLabel = sender.displayName || sender.username
  // Notifications are decoration on a completed transaction: a failure here
  // must not turn a delivered gift into a 500.
  await createNotification(
    receiverId,
    'gift_received',
    'Dostałeś prezent!',
    `${senderLabel} podarował Ci: ${item.name}`,
    '/profile',
    senderId,
  ).catch((err) => console.error('[gifts notify]', err))

  return NextResponse.json({
    ok: true,
    gift: {
      item: {
        id: item.id,
        name: item.name,
        icon: item.icon,
        imageUrl: item.imageUrl,
        category: item.category,
        itemType: item.itemType,
        rarity: item.rarity,
        frameEffect: item.frameEffect,
        titleEffect: item.titleEffect,
      },
      receiver: {
        id: receiver.id,
        username: receiver.username,
        displayName: receiver.displayName || receiver.username,
        avatarUrl: receiver.avatarUrl,
      },
      spent: { currency, amount: price, salePercent },
      balance,
    },
  })
}
