import { cancelMyOrder, coinCancelSchema } from '@/lib/gorkaCoin'
import { changeCoin } from '../guard'

/*
 * POST /api/coin/cancel { id }: the player takes back an order they paid for,
 * for as long as it waits. Both currencies return in full and the coin goes
 * back on sale (lib/gorkaCoin.ts). Answers with CoinBalance; 409 for a prize
 * and for an order that is closed.
 */
export async function POST(request: Request) {
  return changeCoin(request, coinCancelSchema, (userId, { id }) => cancelMyOrder(userId, id))
}
