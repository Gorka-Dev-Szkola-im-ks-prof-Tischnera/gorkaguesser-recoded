import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminOrMod } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'
import { orderedPair } from '@/lib/altLinks'

const schema = z.object({
  userAId: z.number().int().positive(),
  userBId: z.number().int().positive(),
  /** "clear" removes the verdict, putting the pair back among the suspects. */
  status: z.enum(['confirmed', 'rejected', 'clear']),
  note: z.string().trim().max(300).optional(),
})

/**
 * A moderator's verdict on two accounts. "confirmed" means the same person and
 * makes a later bot ban cover both; "rejected" means different people (the
 * usual answer for classmates on the school wifi) and stops the pair being
 * suggested again. Neither changes anything about either account by itself.
 */
export async function POST(req: Request) {
  const session = await requireAdminOrMod()
  if (!session) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success || parsed.data.userAId === parsed.data.userBId) {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  }

  const [userAId, userBId] = orderedPair(parsed.data.userAId, parsed.data.userBId)

  if (parsed.data.status === 'clear') {
    await prisma.altLink.deleteMany({ where: { userAId, userBId } })
    return NextResponse.json({ ok: true })
  }

  const found = await prisma.user.count({ where: { id: { in: [userAId, userBId] } } })
  if (found !== 2) return NextResponse.json({ error: 'Nie znaleziono konta' }, { status: 404 })

  const data = {
    status: parsed.data.status,
    note: parsed.data.note ?? '',
    reviewedById: parseInt(session.user.id),
  }
  await prisma.altLink.upsert({
    where: { userAId_userBId: { userAId, userBId } },
    create: { userAId, userBId, ...data },
    update: data,
  })
  return NextResponse.json({ ok: true })
}
