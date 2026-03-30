import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { writeFile } from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'

async function requireAdmin() {
  const session = await auth()
  if (!session) return null
  const user = await prisma.user.findUnique({ where: { id: parseInt(session.user.id) }, select: { isAdmin: true } })
  return user?.isAdmin ? session : null
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const { id } = await params
    const itemId = parseInt(id)
    if (isNaN(itemId)) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const form = await request.formData()

    const data: Record<string, unknown> = {}
    if (form.has('name')) data.name = form.get('name')
    if (form.has('description')) data.description = form.get('description')
    if (form.has('category')) data.category = form.get('category')
    if (form.has('itemType')) data.itemType = form.get('itemType')
    if (form.has('price')) data.price = parseInt(form.get('price') as string)
    if (form.has('currency')) data.currency = form.get('currency')
    if (form.has('icon')) data.icon = form.get('icon')
    if (form.has('requiresItemId')) data.requiresItemId = form.get('requiresItemId') ? parseInt(form.get('requiresItemId') as string) : null
    if (form.has('isDailyFree')) data.isDailyFree = form.get('isDailyFree') === 'true'
    if (form.has('isActive')) data.isActive = form.get('isActive') === 'true'
    if (form.has('titleEffect')) data.titleEffect = form.get('titleEffect') || null
    if (form.has('isLimitedEdition')) data.isLimitedEdition = form.get('isLimitedEdition') === 'true'
    if (form.has('limitedUntil')) {
      const raw = form.get('limitedUntil') as string
      data.limitedUntil = raw ? new Date(raw) : null
    }

    const imageFile = form.get('imageFile') as File | null
    if (imageFile && imageFile.size > 0) {
      const ext = imageFile.name.split('.').pop() ?? 'png'
      const filename = `${randomUUID()}.${ext}`
      const buffer = Buffer.from(await imageFile.arrayBuffer())
      const savePath = path.join(process.cwd(), 'public', 'cosmetics', filename)
      await writeFile(savePath, buffer)
      data.imageUrl = `/cosmetics/${filename}`
    }

    const particleFile = form.get('particleFile') as File | null
    if (particleFile && particleFile.size > 0) {
      const ext = particleFile.name.split('.').pop() ?? 'png'
      const filename = `particle_${randomUUID()}.${ext}`
      const buffer = Buffer.from(await particleFile.arrayBuffer())
      const savePath = path.join(process.cwd(), 'public', 'cosmetics', filename)
      await writeFile(savePath, buffer)
      data.particleImageUrl = `/cosmetics/${filename}`
    }

    const item = await prisma.shopItem.update({ where: { id: itemId }, data })
    return NextResponse.json(item)
  } catch (err) {
    console.error('[admin cosmetics PUT]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const { id } = await params
    const itemId = parseInt(id)
    if (isNaN(itemId)) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    await prisma.shopItem.update({ where: { id: itemId }, data: { isActive: false } })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[admin cosmetics DELETE]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
