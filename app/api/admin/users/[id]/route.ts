import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

async function requireAdmin() {
  const session = await auth()
  if (!session?.user.isAdmin) return null
  return session
}

const bodySchema = z.object({ isModerator: z.boolean() })

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { id } = await params
  const userId = parseInt(id)
  if (isNaN(userId)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

  try {
    const body = bodySchema.safeParse(await request.json())
    if (!body.success) return NextResponse.json({ error: body.error.issues[0].message }, { status: 400 })

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { isModerator: body.data.isModerator },
      select: { id: true, username: true, isAdmin: true, isModerator: true },
    })
    return NextResponse.json(updated)
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
