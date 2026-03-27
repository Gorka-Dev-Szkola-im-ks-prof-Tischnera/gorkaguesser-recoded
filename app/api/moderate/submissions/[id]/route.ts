import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/notifications'

async function requireMod() {
  const session = await auth()
  if (!session?.user?.id) return null
  if (!session.user.isAdmin && !session.user.isModerator) return null
  return session
}

const bodySchema = z.object({
  action: z.enum(['approve', 'reject']),
  name: z.string().min(1).max(100).optional(),
  floor: z.number().int().min(1).max(4).optional(),
  x: z.number().finite().optional(),
  y: z.number().finite().optional(),
  rejectionReason: z.string().max(500).optional(),
})

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireMod()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = await params
  const panoramaId = parseInt(id)
  if (isNaN(panoramaId)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

  try {
    const body = bodySchema.safeParse(await request.json())
    if (!body.success) return NextResponse.json({ error: body.error.issues[0].message }, { status: 400 })

    const { action, name, floor, x, y, rejectionReason } = body.data
    const reviewerId = parseInt(session.user.id)

    if (action === 'reject' && !rejectionReason?.trim()) {
      return NextResponse.json({ error: 'Podaj powód odrzucenia' }, { status: 400 })
    }

    const updated = await prisma.panorama.update({
      where: { id: panoramaId },
      data: {
        status: action === 'approve' ? 'approved' : 'rejected',
        isActive: action === 'approve',
        reviewedById: reviewerId,
        reviewedAt: new Date(),
        ...(action === 'reject' && { rejectionReason: rejectionReason!.trim() }),
        ...(name !== undefined && { name }),
        ...(floor !== undefined && { floor }),
        ...(x !== undefined && { x }),
        ...(y !== undefined && { y }),
      },
      select: { id: true, name: true, uploadedById: true },
    })

    if (action === 'reject' && updated.uploadedById) {
      await createNotification(
        updated.uploadedById,
        'submission_rejected',
        'Lokacja odrzucona',
        `Twoja lokacja "${updated.name}" została odrzucona. Powód: ${rejectionReason!.trim()}`,
      )
    }

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
