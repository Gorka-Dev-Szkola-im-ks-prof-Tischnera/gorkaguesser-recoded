import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminOrMod, canModerateTarget } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await requireAdminOrMod()
  if (!staff) {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  }

  const { id } = await params
  let reason: string
  try {
    ;({ reason } = z.object({ reason: z.string().min(1, 'Podaj powód').max(500) }).parse(await req.json()))
  } catch {
    return NextResponse.json({ error: 'Podaj powód (max 500 znaków)' }, { status: 400 })
  }

  const userId = parseInt(id)
  // Staff protection: no action against admins, and moderators only by an admin.
  if (!(await canModerateTarget(staff, userId))) {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  }
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { isBanned: true, banReason: reason },
  })

  await createNotification(userId, 'ban', 'Twoje konto zostało zablokowane', `Powód: ${reason}`)

  return NextResponse.json({ isBanned: updated.isBanned, banReason: updated.banReason })
}
