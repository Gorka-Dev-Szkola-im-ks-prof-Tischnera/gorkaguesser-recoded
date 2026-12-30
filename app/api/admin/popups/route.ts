import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/adminAuth'
import { requireSameOrigin } from '@/lib/originCheck'
import { adminPopups, createPopup, orderPopups, popupInputSchema } from '@/lib/popups'

/**
 * /api/admin/popups: the list behind the pop-ups of the day (lib/popups.ts), for admins.
 *
 *   GET   every pop-up in the order they are shown
 *   POST  PopupInput: a new one, at the end of the list
 *   PUT   { ids } the new order
 *
 * Every call answers with the whole list, so the panel never has to guess what it looks like now.
 */

export const dynamic = 'force-dynamic'

const orderSchema = z.object({ ids: z.array(z.number().int().positive().max(2_147_483_647)).min(1).max(500) })

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  try {
    return NextResponse.json({ popups: await adminPopups() })
  } catch (err) {
    console.error('[admin popups GET]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const wrongOrigin = requireSameOrigin(request)
  if (wrongOrigin) return wrongOrigin
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })

  const popup = popupInputSchema.safeParse(await request.json().catch(() => null))
  if (!popup.success) return NextResponse.json({ error: popup.error.issues[0].message }, { status: 400 })
  try {
    const id = await createPopup(Number(session.user.id), popup.data)
    console.info('[admin popups] create', { admin: session.user.id, id, target: popup.data.target })
    return NextResponse.json({ popups: await adminPopups() }, { status: 201 })
  } catch (err) {
    console.error('[admin popups POST]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  const wrongOrigin = requireSameOrigin(request)
  if (wrongOrigin) return wrongOrigin
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })

  const order = orderSchema.safeParse(await request.json().catch(() => null))
  if (!order.success) return NextResponse.json({ error: 'Nieprawidłowa kolejność' }, { status: 400 })
  try {
    await orderPopups(order.data.ids)
    console.info('[admin popups] order', { admin: session.user.id, ids: order.data.ids })
    return NextResponse.json({ popups: await adminPopups() })
  } catch (err) {
    console.error('[admin popups PUT]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
