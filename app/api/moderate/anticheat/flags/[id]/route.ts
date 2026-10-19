import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminOrMod } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'

const schema = z.object({
  action: z.literal('dismiss'),
  note: z.string().trim().max(300).optional(),
})

/**
 * Close a bot flag as a false alarm. Banning goes through
 * /api/moderate/users/[id]/bot-ban instead, which closes the flag itself.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminOrMod()
  if (!session) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  const id = parseInt((await params).id)
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!Number.isInteger(id) || !parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

  const updated = await prisma.botFlag.updateMany({
    where: { id, status: 'open' },
    data: {
      status: 'dismissed',
      reviewedById: parseInt(session.user.id),
      reviewedAt: new Date(),
      note: parsed.data.note ?? null,
    },
  })
  if (updated.count === 0) return NextResponse.json({ error: 'Flaga jest już zamknięta' }, { status: 409 })
  return NextResponse.json({ ok: true })
}
