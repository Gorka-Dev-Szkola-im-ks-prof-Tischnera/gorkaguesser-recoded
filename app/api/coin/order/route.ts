import { checkRateLimit, createRateLimitStore, refundRateLimit } from '@/lib/rateLimit'
import { changeMyContact, coinContactSchema, coinOrderSchema, orderCoin } from '@/lib/gorkaCoin'
import { changeCoin } from '../guard'

/*
 * /api/coin/order: a player's order for a GorkaCoin. Rules: lib/gorkaCoin.ts.
 *
 *   POST  { discord?, instagram?, pickup }      buys one (CoinOrderInput)
 *         402 not enough from playing, 409 the last one is gone or they have
 *         theirs, both with the sentence to show
 *   PATCH { id, discord?, instagram?, pickup }  new contact for an order that
 *         waits, bought or won
 *
 * Both answer with CoinBalance.
 */

// Ordering and taking it back tells every admin twice, so a player gets a few
// rounds of it a day. Only an order that went through counts: not a refusal, and
// not an error of ours, or a bad minute of the database would cost them the day.
const orders = createRateLimitStore()
const ORDERS_A_DAY = 5
const DAY_MS = 24 * 60 * 60_000

export async function POST(request: Request) {
  return changeCoin(request, coinOrderSchema, async (userId, contact) => {
    const key = String(userId)
    if (!checkRateLimit(orders, key, ORDERS_A_DAY, DAY_MS)) {
      return { ok: false, status: 429, error: 'Dziś było już kilka zamówień i rezygnacji. Wróć po monetę jutro.' }
    }
    let ordered = false
    try {
      const result = await orderCoin(userId, contact)
      ordered = result.ok
      return result
    } finally {
      if (!ordered) refundRateLimit(orders, key)
    }
  })
}

export async function PATCH(request: Request) {
  return changeCoin(request, coinContactSchema, (userId, { id, ...contact }) => changeMyContact(userId, id, contact))
}
