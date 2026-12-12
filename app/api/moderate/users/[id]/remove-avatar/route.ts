import { NextResponse } from 'next/server'
import { requireAdminOrMod, canModerateTarget } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'
import { invalidateCosmetics } from '@/lib/cosmetics'
import { createNotification } from '@/lib/notifications'

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await requireAdminOrMod()
  if (!staff) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { id } = await params
  const userId = parseInt(id)
  // Staff protection: no action against admins, and moderators only by an admin.
  if (!(await canModerateTarget(staff, userId))) {
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })
  }

  await prisma.user.update({ where: { id: userId }, data: { avatarUrl: null } })
  invalidateCosmetics(userId)

  await createNotification(
    userId,
    'content_removed',
    'Treść usunięta',
    'Moderator usunął Twój avatar za naruszenie regulaminu',
    '/profile',
  )

  return NextResponse.json({ ok: true })
}
