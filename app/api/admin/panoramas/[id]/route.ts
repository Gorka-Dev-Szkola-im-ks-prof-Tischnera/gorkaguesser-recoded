import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

async function requireAdminOrMod() {
  const session = await auth()
  if (!session?.user?.id) return null
  const user = await prisma.user.findUnique({ where: { id: parseInt(session.user.id) }, select: { isAdmin: true, isModerator: true } })
  if (!user?.isAdmin && !user?.isModerator) return null
  return session
}

async function requireAdmin() {
  const session = await auth()
  if (!session?.user?.id) return null
  const user = await prisma.user.findUnique({ where: { id: parseInt(session.user.id) }, select: { isAdmin: true } })
  if (!user?.isAdmin) return null
  return session
}

const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  floor: z.number().int().min(1).max(5).optional(),
  x: z.number().finite().optional(),
  y: z.number().finite().optional(),
  isActive: z.boolean().optional(),
  validFloors: z.array(z.number().int().min(1).max(5)).optional(),
})

type UpdateData = Omit<z.infer<typeof updateSchema>, 'validFloors'> & { validFloors?: string }

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdminOrMod())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const { id } = await params
    const body = await request.json()
    const parsed = updateSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })

    const { validFloors, ...rest } = parsed.data
    const updateData: UpdateData = { ...rest }
    if (validFloors !== undefined) updateData.validFloors = JSON.stringify(validFloors)

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const panorama = await prisma.panorama.update({
      where: { id: parseInt(id) },
      data: updateData as any,
    })
    return NextResponse.json(panorama)
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const { id } = await params
    await prisma.panorama.update({ where: { id: parseInt(id) }, data: { isActive: false } })
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
