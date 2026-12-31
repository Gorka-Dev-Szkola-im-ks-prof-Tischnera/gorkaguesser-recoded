import { prisma } from '@/lib/prisma'
import { STREAK_SELECT, displayStreak } from '@/lib/streak'
import { effectiveSalePercent, isItemAvailable, todayString, type DailyShopSnapshot } from '@/lib/shopPricing'
import { daysUntil, getDailyRotation, isStandingOffer } from '@/lib/shopRotation'
import { BUNDLE_DISCOUNT_PERCENT, SHOP_BUNDLES, quoteBundle, resolveBundle } from '@/lib/shopBundles'
import { currentSeasonSafe, seasonToJson } from '@/lib/season'
import { seasonDaysLeft, seasonLabel } from '@/lib/seasonPass'
import { accountAgeDays } from '@/lib/accountAge'
import { isSellableCategory } from '@/lib/chatStickers'
import { isRetired, seasonTag } from '@/lib/seasonItems'

/*
 * The shop listing behind GET /api/shop: the catalogue plus today's shelf,
 * for guests and players. Also called by app/(app)/shop/page.tsx so a
 * guest's (and a crawler's) first HTML already holds the shelf.
 *
 * The shelf comes from lib/shopRotation.ts: the "Stała oferta" (isPermanent)
 * never rotates, and every other active item takes turns in fixed slots per
 * category, longest-unseen first, one rotation per UTC day. Prices and the
 * "on the shelf" rule come from lib/shopPricing.ts, the same helpers
 * /api/shop/buy and /api/gifts charge with, so the price shown is the price
 * charged.
 *
 * Things of a season that is over (lib/seasonItems.ts) are not among `items`:
 * nobody can buy them any more. `past` shows some of them, the rarest first,
 * as what those seasons had and what this player has kept.
 *
 * Response (fields added for the season shop are marked +):
 * {
 *   items: [{
 *     id, name, description, icon, imageUrl, category, itemType, rarity,
 *     isPermanent, isLimitedEdition, limitedUntil, price, currency, onSale,
 *     salePercent, originalPrice, saleEndsAt, stock, isDailyFree,
 *     requiresItemId, particleColor, particleImageUrl, titleEffect,
 *     frameEffect, pinEffect,
 *     + nameEffect: string | null      (category 'name_style': a lib/nameStyles.ts id)
 *     + stickerId: string | null       (category 'sticker': a lib/chatStickers.ts id)
 *     required*, lastRotatedAt, lastSaleAt, isLocked,
 *     inRotation: boolean              (purchasable today)
 *     + rotation: 'stala' | 'dzis' | 'poza'
 *         stala: Stała oferta, always here; dzis: on today's shelf (or a daily
 *         free item or live limited edition); poza: not on sale today
 *     + leavesAt: ISO | null           (dzis, rotating: when it leaves; null = stays a while)
 *     + nextReturnAt: ISO | null       (poza: UTC day it is next on the shelf; an estimate)
 *     + returnsInDays: number | null   (poza: for "Wraca za ~N dni"; null: not before its
 *                                       season ends, or further away than the estimate looks)
 *     + createdAt: ISO                 (for the "Nowe" sort)
 *     + isNew: boolean                 (a cosmetic on the newest open season's track, not a
 *                                       Stała oferta: the "Nowość" badge)
 *     + passLevel: number | null       (its level on that track)
 *     + season: { key, name, gone } | null  (the season it leaves the shop with; null: it stays)
 *     owned, quantity, isEquipped, dailyFreeClaimed,
 *   }],
 *   + past: [{ the same fields }],     (season.gone is true, inRotation false, never on sale;
 *                                       at most PAST_SHOWN)
 *   resetAt: ISO,                      (next rotation, UTC midnight)
 *   + rotation: { date, resetAt, slots: { [category]: number } },
 *   + bundles: [{ id, name, description, icon, itemIds, items: [{ id, name, category, icon, rarity,
 *       price, currency, owned, frameEffect, pinEffect, nameEffect, stickerId, titleEffect, season }],
 *       price: { coins, gems }, fullPrice: { coins, gems }, discountPercent,
 *       maxDiscountPercent, missingCount, ownedAll }],
 *     (buy with POST /api/shop/bundle { bundleId })
 *   + season: { key, number, name, label, startsAt, endsAt, preview, daysLeft } | null,
 *   + newSeason: { key, label } | null  (the season whose track the isNew items are on)
 *   userStats: { level, gamesPlayed, totalScore, dailyStreak, accountAgeDays },
 * }
 */
export type ShopListing = NonNullable<Awaited<ReturnType<typeof buildShopListing>>>

/** How many things of finished seasons the shop shows. */
const PAST_SHOWN = 24

/** Low to high. Anything unknown counts as less than common. */
const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary']

/** The listing for `userId` (null: a guest), or null when that account is gone. */
export async function buildShopListing(userId: number | null) {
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
  if (userId && !dbUser) return null
  const user = dbUser ?? { level: 0, gamesPlayed: 0, totalScore: 0, dailyStreak: 0, streakLastDay: null, streakBest: 0, createdAt: new Date() }
  // See the note in /api/shop/buy: gates read the displayed streak, not the
  // stored one, so the listing and the purchase agree.
  const liveStreak = displayStreak(user)
  const accountAge = accountAgeDays(user.createdAt)

  const [rotation, season, newestSeason] = await Promise.all([
    getDailyRotation(now),
    currentSeasonSafe(),
    // "Nowość" (shop UI): the newest season that has not ended, the live one
    // or the next one already seeded. Its track items are the new content.
    prisma.season.findFirst({
      where: { endedAt: null, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
      orderBy: [{ startsAt: 'desc' }, { number: 'desc' }],
      select: { key: true, name: true },
    }),
  ])
  const newTrack = newestSeason
    ? await prisma.levelReward.findMany({
        where: { season: newestSeason.key, isActive: true, rewardItemId: { not: null } },
        select: { rewardItemId: true, requiredLevel: true },
      })
    : []
  const passLevelOf = new Map(newTrack.map((r) => [r.rewardItemId as number, r.requiredLevel]))
  // "Nowość" is for the season's own cosmetics. The track also hands out
  // boosts, chests and the Stała oferta, which the shop sold all along.
  const NEW_KINDS = new Set(['avatar_frame', 'profile_theme', 'title', 'font', 'guess_pin', 'name_style', 'sticker'])
  // The same snapshot `/api/shop/buy` and `/api/gifts` read, so the price on
  // the shelf is the price at the till. See lib/shopPricing.ts.
  const snapshot: DailyShopSnapshot = rotation
  const { seasons } = rotation

  const ownedMap = new Map(ownedRows.map((r) => [r.itemId, r]))
  const claimedSet = new Set(claimedToday.map((c) => c.itemId))

  const listed = allItems
    .filter((item) => {
      // Omit expired limited edition items entirely
      if (item.isLimitedEdition && item.limitedUntil && item.limitedUntil <= now) return false
      // Chat stickers are not listed until chat can send them (lib/chatStickers.ts).
      if (!isSellableCategory(item.category)) return false
      return true
    })
    .map((item) => {
      const inv = ownedMap.get(item.id)
      const salePercent = effectiveSalePercent(item, snapshot, now)

      // inRotation: daily-free items, live limited editions and the Stała
      // oferta are always available; everything else must be on today's shelf.
      const inRotation = isItemAvailable(item, snapshot, now)
      const standing = isStandingOffer(item)
      const leaves = rotation.leavesAt.get(item.id) ?? null
      const returns = !inRotation ? rotation.returnsAt.get(item.id) ?? null : null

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
        onSale: salePercent > 0,
        salePercent,
        originalPrice: salePercent > 0 ? item.price : null,
        saleEndsAt: item.saleEndsAt,
        stock: item.stock,
        isDailyFree: item.isDailyFree,
        requiresItemId: item.requiresItemId,
        particleColor: item.particleColor,
        particleImageUrl: item.particleImageUrl,
        titleEffect: item.titleEffect,
        frameEffect: item.frameEffect,
        pinEffect: item.pinEffect,
        nameEffect: item.nameEffect,
        stickerId: item.stickerId,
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
          accountAge < item.requiredAccountAgeDays
        ),
        inRotation,
        rotation: standing ? 'stala' : inRotation ? 'dzis' : 'poza',
        leavesAt: inRotation && !standing && leaves ? leaves.toISOString() : null,
        nextReturnAt: returns ? returns.toISOString() : null,
        returnsInDays: returns ? daysUntil(returns, now) : null,
        createdAt: item.createdAt.toISOString(),
        isNew: passLevelOf.has(item.id) && !item.isPermanent && NEW_KINDS.has(item.category),
        passLevel: passLevelOf.get(item.id) ?? null,
        season: seasonTag(item, seasons),
        owned: !!inv,
        quantity: inv?.quantity ?? 0,
        isEquipped: inv?.isEquipped ?? false,
        dailyFreeClaimed: claimedSet.has(item.id),
      }
    })
  const items = listed.filter((i) => !i.season?.gone)
  const past = listed
    .filter((i) => i.season?.gone)
    .sort((a, b) =>
      RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) || Number(b.owned) - Number(a.owned) || a.id - b.id)
    .slice(0, PAST_SHOWN)

  const ownedIds = new Set(ownedRows.map((r) => r.itemId))
  const sold = allItems.filter((i) => !isRetired(i, seasons))
  const bundles = SHOP_BUNDLES.flatMap((bundle) => {
    const bundleItems = resolveBundle(bundle, sold)
    if (!bundleItems) return []
    const quote = quoteBundle(bundleItems, ownedIds)
    return [{
      id: bundle.id,
      name: bundle.name,
      description: bundle.description,
      icon: bundle.icon,
      itemIds: bundleItems.map((i) => i.id),
      items: bundleItems.map((i) => ({
        id: i.id,
        name: i.name,
        category: i.category,
        icon: i.icon,
        rarity: i.rarity,
        price: i.price,
        currency: i.currency,
        owned: ownedIds.has(i.id),
        frameEffect: i.frameEffect,
        pinEffect: i.pinEffect,
        nameEffect: i.nameEffect,
        stickerId: i.stickerId,
        titleEffect: i.titleEffect,
        season: seasonTag(i, seasons),
      })),
      price: quote.price,
      fullPrice: quote.fullPrice,
      discountPercent: quote.discountPercent,
      maxDiscountPercent: BUNDLE_DISCOUNT_PERCENT,
      missingCount: quote.missingIds.length,
      ownedAll: quote.missingIds.length === 0,
    }]
  })

  return {
    items,
    past,
    resetAt: rotation.resetAt.toISOString(),
    rotation: { date: rotation.date, resetAt: rotation.resetAt.toISOString(), slots: rotation.slots },
    bundles,
    season: season && season.id > 0 ? { ...seasonToJson(season), daysLeft: seasonDaysLeft(season.endsAt, now) } : null,
    newSeason: newestSeason ? { key: newestSeason.key, label: seasonLabel(newestSeason.name) } : null,
    userStats: {
      level: user.level,
      gamesPlayed: user.gamesPlayed,
      totalScore: user.totalScore,
      dailyStreak: liveStreak,
      accountAgeDays: accountAge,
    },
  }
}
