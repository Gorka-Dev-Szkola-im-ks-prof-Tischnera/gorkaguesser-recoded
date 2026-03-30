import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { writeFile } from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'

export const dynamic = 'force-dynamic'

async function requireAdmin() {
  const session = await auth()
  if (!session) return null
  const user = await prisma.user.findUnique({ where: { id: parseInt(session.user.id) }, select: { isAdmin: true } })
  return user?.isAdmin ? session : null
}

export async function GET() {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const items = await prisma.shopItem.findMany({ orderBy: { createdAt: 'desc' } })
    return NextResponse.json(items)
  } catch (err) {
    console.error('[admin cosmetics GET]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const form = await request.formData()

    const name = form.get('name') as string
    const description = form.get('description') as string
    const category = form.get('category') as string
    const itemType = (form.get('itemType') as string) || 'cosmetic'
    const price = parseInt(form.get('price') as string)
    const currency = form.get('currency') as string
    const icon = (form.get('icon') as string) || '📦'
    const requiresItemId = form.get('requiresItemId') ? parseInt(form.get('requiresItemId') as string) : null
    const isDailyFree = form.get('isDailyFree') === 'true'
    const isActive = form.get('isActive') !== 'false'

    const rarity = (form.get('rarity') as string) || 'common'
    const isPermanent = form.get('isPermanent') === 'true'
    const isLimitedEdition = form.get('isLimitedEdition') === 'true'
    const limitedUntilRaw = form.get('limitedUntil') as string | null
    const limitedUntil = limitedUntilRaw ? new Date(limitedUntilRaw) : null
    const particleColor = (form.get('particleColor') as string) || null
    const particleImageUrl = (form.get('particleImageUrl') as string) || null
    const titleEffect = (form.get('titleEffect') as string) || null

    if (!name || !description || !category || isNaN(price) || !currency) {
      return NextResponse.json({ error: 'Brakujące wymagane pola' }, { status: 400 })
    }

    let imageUrl: string | null = null
    const imageFile = form.get('imageFile') as File | null
    if (imageFile && imageFile.size > 0) {
      const ext = imageFile.name.split('.').pop() ?? 'png'
      const filename = `${randomUUID()}.${ext}`
      const buffer = Buffer.from(await imageFile.arrayBuffer())
      const savePath = path.join(process.cwd(), 'public', 'cosmetics', filename)
      await writeFile(savePath, buffer)
      imageUrl = `/cosmetics/${filename}`
    }

    // Handle particle image upload
    let resolvedParticleImageUrl: string | null = particleImageUrl || null
    const particleFile = form.get('particleFile') as File | null
    if (particleFile && particleFile.size > 0) {
      const ext = particleFile.name.split('.').pop() ?? 'png'
      const filename = `particle_${randomUUID()}.${ext}`
      const buffer = Buffer.from(await particleFile.arrayBuffer())
      const savePath = path.join(process.cwd(), 'public', 'cosmetics', filename)
      await writeFile(savePath, buffer)
      resolvedParticleImageUrl = `/cosmetics/${filename}`
    }

    const item = await prisma.shopItem.create({
      data: { name, description, icon, imageUrl, category, itemType, rarity, isPermanent, isLimitedEdition, limitedUntil, price, currency, requiresItemId, isDailyFree, isActive, particleColor: particleColor || null, particleImageUrl: resolvedParticleImageUrl, titleEffect: titleEffect || null },
    })

    return NextResponse.json(item)
  } catch (err) {
    console.error('[admin cosmetics POST]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
