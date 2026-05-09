import { NextResponse } from 'next/server'
import { requireAdminOrMod } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  if (!(await requireAdminOrMod())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const submissions = await prisma.panorama.findMany({
      where: { status: 'pending' },
      orderBy: { createdAt: 'asc' },
      include: { uploadedBy: { select: { username: true } } },
    })
    return NextResponse.json(submissions)
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
