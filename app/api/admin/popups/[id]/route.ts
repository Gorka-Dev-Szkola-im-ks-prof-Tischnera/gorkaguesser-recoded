import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/adminAuth'
import { requireSameOrigin } from '@/lib/originCheck'
import { adminPopups, deletePopup, popupInputSchema, updatePopup } from '@/lib/popups'

/**
 * /api/admin/popups/[id]: one pop-up of the day, for admins. Both calls answer with the whole list.
 *
 *   PATCH   any part of PopupInput. `republish: true` shows it again to those who had muted: a fixed typo alone does not
 *   DELETE  removes it
 */

export const dynamic = 'force-dynamic'

interface Context { params: Promise<{ id: string }> }

const idSchema = z.string().regex(/^\d{1,9}$/).transform(Number)
const changeSchema = popupInputSchema.partial().extend({ republish: z.boolean({ message: 'Nieprawidłowe dane' }).optional() })

const GONE = 'Tego popupu już nie ma'

export async function PATCH(request: Request, { params }: Context) {
  const wrongOrigin = requireSameOrigin(request)
  if (wrongOrigin) return wrongOrigin
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })

  const id = idSchema.safeParse((await params).id)
  if (!id.success) return NextResponse.json({ error: GONE }, { status: 404 })
  const body = changeSchema.safeParse(await request.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: body.error.issues[0].message }, { status: 400 })
  const { republish = false, ...change } = body.data
  if (!republish && Object.keys(change).length === 0) return NextResponse.json({ error: 'Nie ma nic do zapisania' }, { status: 400 })

  try {
    if (!(await updatePopup(id.data, change, republish))) return NextResponse.json({ error: GONE }, { status: 404 })
    console.info('[admin popups] edit', { admin: session.user.id, id: id.data, fields: Object.keys(change), republish })
    return NextResponse.json({ popups: await adminPopups() })
  } catch (err) {
    console.error('[admin popups PATCH]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const wrongOrigin = requireSameOrigin(request)
  if (wrongOrigin) return wrongOrigin
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })

  const id = idSchema.safeParse((await params).id)
  if (!id.success) return NextResponse.json({ error: GONE }, { status: 404 })
  try {
    if (!(await deletePopup(id.data))) return NextResponse.json({ error: GONE }, { status: 404 })
    console.info('[admin popups] delete', { admin: session.user.id, id: id.data })
    return NextResponse.json({ popups: await adminPopups() })
  } catch (err) {
    console.error('[admin popups DELETE]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
