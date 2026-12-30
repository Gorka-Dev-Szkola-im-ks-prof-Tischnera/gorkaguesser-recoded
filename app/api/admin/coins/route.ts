import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/adminAuth'
import { adminCoins, changeCoinSettings, giveCoin } from '@/lib/gorkaCoin'
import { changeCoins } from './guard'

/*
 * /api/admin/coins: the "monety" tab. Rules: lib/gorkaCoin.ts.
 *
 *   GET    everything the tab shows, contacts included (AdminCoins)
 *   PATCH  { shopLeft?, rankLeft?, otherLeft?, autoRanking?, onePerPerson? }
 *          409 when the parts would add up to more coins than are free
 *   POST   { username, source, note? }   a free coin for somebody
 *          404 no such player, 409 they have one or the part is empty
 *
 * Admins only: moderators never see who left which contact.
 */

const part = z.number({ error: 'Podaj liczbę monet.' }).int({ error: 'Monety są tylko całe.' })
  .min(0, { error: 'Mniej niż zero się nie da.' }).max(1000, { error: 'Tylu monet nie ma.' })

const settingsSchema = z.object({
  shopLeft: part.optional(),
  rankLeft: part.optional(),
  otherLeft: part.optional(),
  autoRanking: z.boolean({ error: 'Nieprawidłowe dane.' }).optional(),
  onePerPerson: z.boolean({ error: 'Nieprawidłowe dane.' }).optional(),
}, { error: 'Nieprawidłowe dane.' }).refine((change) => Object.values(change).some((v) => v !== undefined), { error: 'Nie ma czego zmienić.' })

const giftSchema = z.object({
  username: z.string({ error: 'Wpisz nick.' }).trim().min(1, { error: 'Wpisz nick.' }).max(60, { error: 'Nie ma gracza o takim nicku.' }),
  source: z.enum(['ranking', 'contest', 'help', 'other'], { error: 'Wybierz, za co jest ta moneta.' }),
  note: z.string({ error: 'Nieprawidłowe dane.' }).trim().max(200, { error: 'Notatka ma do 200 znaków.' }).optional(),
}, { error: 'Nieprawidłowe dane.' })

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  try {
    return NextResponse.json(await adminCoins())
  } catch (err) {
    console.error('[admin coins]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  return changeCoins(request, settingsSchema, (adminId, change) => changeCoinSettings(change, adminId))
}

export async function POST(request: Request) {
  return changeCoins(request, giftSchema, (adminId, gift) => giveCoin(gift, adminId))
}
