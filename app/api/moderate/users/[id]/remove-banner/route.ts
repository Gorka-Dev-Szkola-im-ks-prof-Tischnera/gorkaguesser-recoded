import { NextResponse } from 'next/server'
import { requireAdminOrMod, canModerateTarget } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'
import { deleteFile } from '@/lib/s3'
import { forgetCover } from '@/app/api/profile/cover'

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

  const before = await prisma.user.findUnique({ where: { id: userId }, select: { bannerUrl: true } })
  await prisma.user.update({ where: { id: userId }, data: { bannerUrl: null } })
  forgetCover(userId)

  // The picture itself goes too: its address would still show it. Only what this app stored under banners/.
  const publicBase = (process.env.R2_PUBLIC_URL ?? '').replace(/\/$/, '')
  if (publicBase && before?.bannerUrl?.startsWith(`${publicBase}/banners/`)) {
    await deleteFile(before.bannerUrl.slice(publicBase.length + 1)).catch((e) => console.error('Banner file could not be deleted', e))
  }

  await createNotification(
    userId,
    'content_removed',
    'Treść usunięta',
    'Moderator usunął Twój baner za naruszenie regulaminu',
    '/profile',
  )

  return NextResponse.json({ ok: true })
}
