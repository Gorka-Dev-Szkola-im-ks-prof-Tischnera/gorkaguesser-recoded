import { NextResponse } from 'next/server'
import { z } from 'zod'
import { cancelCoinOrder, handOverCoin, reopenCoinOrder } from '@/lib/gorkaCoin'
import { changeCoins } from '../guard'

/*
 * PATCH /api/admin/coins/[id]: one order (CoinOrderAction in lib/apiTypes.ts).
 *
 *   { action: 'hand', serial }  it is in their hands, with the number on its back
 *   { action: 'cancel' }        calls it off: what was paid goes back to the
 *                               player and the coin to its part
 *   { action: 'reopen' }        it was not handed over after all
 *
 * `hand` and `cancel` need an order that waits, `reopen` one that is handed
 * over; otherwise 409. The player hears about the first two. Answers with
 * AdminCoins.
 */

const idParam = z.string().regex(/^\d{1,9}$/).transform(Number)

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('hand'),
    serial: z.number({ error: 'Wpisz numer z tyłu monety.' }).int({ error: 'Wpisz numer z tyłu monety.' }).max(1_000_000, { error: 'Nie ma monety z takim numerem.' }),
  }),
  z.object({ action: z.literal('cancel') }),
  z.object({ action: z.literal('reopen') }),
], { error: 'Nieprawidłowe dane.' })

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = idParam.safeParse((await params).id)
  if (!id.success) return NextResponse.json({ error: 'Nie ma takiego zamówienia.' }, { status: 404 })
  return changeCoins(request, actionSchema, (adminId, body) => {
    if (body.action === 'hand') return handOverCoin(id.data, body.serial, adminId)
    if (body.action === 'cancel') return cancelCoinOrder(id.data, adminId)
    return reopenCoinOrder(id.data, adminId)
  })
}
