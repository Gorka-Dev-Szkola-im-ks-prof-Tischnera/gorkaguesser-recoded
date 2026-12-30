import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { writeFile } from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'
import { requireAdmin } from '@/lib/adminAuth'
import { loadSeasonIndex } from '@/lib/seasonItems'
import { invalidateRotationCache } from '@/lib/shopRotation'
import { adminItem } from '../adminItem'

/*
 * Edit (PUT) or retire (DELETE) one ShopItem. Admin only. DELETE is a soft
 * delete (isActive = false) so owned copies, rewards and history keep working.
 * `keepAfterSeason` decides whether a season's item stays in the shop when its
 * season is over (lib/seasonItems.ts); it counts at once, also for a season that
 * is over already.
 * See ../route.ts for how cosmetics are stored and drawn.
 */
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
    if (form.has('rarity')) data.rarity = form.get('rarity') || 'common'
    if (form.has('isPermanent')) data.isPermanent = form.get('isPermanent') === 'true'
    if (form.has('particleColor')) data.particleColor = form.get('particleColor') || null
    if (form.has('titleEffect')) data.titleEffect = form.get('titleEffect') || null
    if (form.has('keepAfterSeason')) data.keepAfterSeason = form.get('keepAfterSeason') === 'true'
    if (form.has('isLimitedEdition')) data.isLimitedEdition = form.get('isLimitedEdition') === 'true'
    if (form.has('limitedUntil')) {
      const raw = form.get('limitedUntil') as string
      data.limitedUntil = raw ? new Date(raw) : null
    }

    const MIME_TO_EXT: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
      'image/svg+xml': 'svg',
    }
    const MAX_FILE_SIZE = 5 * 1024 * 1024

    const imageFile = form.get('imageFile') as File | null
    if (imageFile && imageFile.size > 0) {
      if (imageFile.size > MAX_FILE_SIZE) return NextResponse.json({ error: 'Plik jest za duży (max 5 MB)' }, { status: 400 })
      if (!MIME_TO_EXT[imageFile.type]) return NextResponse.json({ error: 'Niedozwolony typ pliku' }, { status: 400 })
      const ext = MIME_TO_EXT[imageFile.type]
      const filename = `${randomUUID()}.${ext}`
      const buffer = Buffer.from(await imageFile.arrayBuffer())
      const savePath = path.join(process.cwd(), 'public', 'cosmetics', filename)
      await writeFile(savePath, buffer)
      data.imageUrl = `/cosmetics/${filename}`
    }

    const particleFile = form.get('particleFile') as File | null
    if (particleFile && particleFile.size > 0) {
      if (particleFile.size > MAX_FILE_SIZE) return NextResponse.json({ error: 'Plik jest za duży (max 5 MB)' }, { status: 400 })
      if (!MIME_TO_EXT[particleFile.type]) return NextResponse.json({ error: 'Niedozwolony typ pliku' }, { status: 400 })
      const ext = MIME_TO_EXT[particleFile.type]
      const filename = `particle_${randomUUID()}.${ext}`
      const buffer = Buffer.from(await particleFile.arrayBuffer())
      const savePath = path.join(process.cwd(), 'public', 'cosmetics', filename)
      await writeFile(savePath, buffer)
      data.particleImageUrl = `/cosmetics/${filename}`
    }

    const item = await prisma.shopItem.update({ where: { id: itemId }, data })
    // An item that leaves with its season leaves a slot, which the next request then fills.
    invalidateRotationCache()
    return NextResponse.json(adminItem(item, await loadSeasonIndex()))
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
