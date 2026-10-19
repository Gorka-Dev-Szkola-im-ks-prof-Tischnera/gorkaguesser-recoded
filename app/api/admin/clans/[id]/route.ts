import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'
import { ensureClanTrack } from '@/lib/clans'

/**
 * Edit a class. The name is deliberately not editable: it is baked into the
 * slug, the URL people share, and the two class titles already handed out.
 * A class that changes name next school year is archived and a new one added.
 *
 * Archiving keeps members and points but stops new points and hides the class
 * from the list. `rebuildTrack` fills any missing tiers without touching
 * existing ones (see `ensureClanTrack`).
 */
const schema = z.object({
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  motto: z.string().trim().max(80).optional(),
  isActive: z.boolean().optional(),
  rebuildTrack: z.literal(true).optional(),
})

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const id = parseInt((await params).id)
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!Number.isInteger(id) || !parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

  const { rebuildTrack, ...data } = parsed.data
  const clan = await prisma.clan.update({ where: { id }, data, select: { id: true, name: true } }).catch(() => null)
  if (!clan) return NextResponse.json({ error: 'Nie znaleziono' }, { status: 404 })
  if (rebuildTrack) await ensureClanTrack(clan)
  return NextResponse.json({ ok: true })
}
