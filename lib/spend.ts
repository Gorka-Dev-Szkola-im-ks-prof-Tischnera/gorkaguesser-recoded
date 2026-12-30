import type { Prisma } from '@/lib/generated/prisma/client'

/**
 * The one way to take coins and gems from a player.
 *
 * A balance has two parts: what came from playing, and what came from rewarded
 * ads (`User.adCoins`, `User.adGems`, written by /api/ads/*). Ads buy anything
 * in the shop, but not the GorkaCoin, which is a real object. So the ad part is
 * counted apart and leaves first: `spend` pays with it before it touches what
 * was earned, and nobody's earned pile shrinks because of a shop purchase that
 * the ads could have covered.
 *
 * Both writes are one conditional UPDATE: it matches the row only while the
 * balance covers the price, so parallel purchases can never spend the same
 * coins twice. `null` means "not enough", and nothing was taken.
 */

export interface Price {
  coins?: number
  gems?: number
}

export interface Balance {
  coins: number
  gems: number
}

/** The columns `earned` reads. */
export interface SplitBalance extends Balance {
  adCoins: number
  adGems: number
}

/** What counts as earned by playing: the balance without the part that came from ads. */
export function earned(user: SplitBalance): Balance {
  return { coins: Math.max(0, user.coins - user.adCoins), gems: Math.max(0, user.gems - user.adGems) }
}

/** A price as two whole, non-negative numbers. Anything else is a bug in the caller, and must not turn into free coins. */
function amounts(price: Price): Balance {
  const coins = price.coins ?? 0
  const gems = price.gems ?? 0
  if (!Number.isSafeInteger(coins) || !Number.isSafeInteger(gems) || coins < 0 || gems < 0) {
    throw new Error(`Not a price: ${coins} coins, ${gems} gems`)
  }
  return { coins, gems }
}

/**
 * Take a price from the whole balance, the ad part first. Call it inside the
 * transaction that hands over what was bought. Returns the new balances, or
 * null when they do not cover it (or the account was banned a moment ago). A
 * currency that costs nothing is not checked.
 */
export async function spend(tx: Prisma.TransactionClient, userId: number, price: Price): Promise<Balance | null> {
  const { coins, gems } = amounts(price)
  const rows = await tx.$queryRaw<Balance[]>`
    UPDATE "User"
    SET "coins" = "coins" - ${coins}::int, "adCoins" = GREATEST(0, "adCoins" - ${coins}::int),
        "gems" = "gems" - ${gems}::int, "adGems" = GREATEST(0, "adGems" - ${gems}::int)
    WHERE "id" = ${userId} AND "isBanned" = false
      AND (${coins}::int = 0 OR "coins" >= ${coins}::int)
      AND (${gems}::int = 0 OR "gems" >= ${gems}::int)
    RETURNING "coins", "gems"`
  return rows[0] ?? null
}

/**
 * Take a price from the earned part only: it has to cover the whole price by
 * itself, and the ad part stays as it is. For the GorkaCoin.
 */
export async function spendEarned(tx: Prisma.TransactionClient, userId: number, price: Price): Promise<Balance | null> {
  const { coins, gems } = amounts(price)
  const rows = await tx.$queryRaw<Balance[]>`
    UPDATE "User"
    SET "coins" = "coins" - ${coins}::int, "gems" = "gems" - ${gems}::int
    WHERE "id" = ${userId}
      AND "coins" - "adCoins" >= ${coins}::int
      AND "gems" - "adGems" >= ${gems}::int
    RETURNING "coins", "gems"`
  return rows[0] ?? null
}
