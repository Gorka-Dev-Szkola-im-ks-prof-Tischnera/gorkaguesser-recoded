import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { writeFile } from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'
import { requireAdmin } from '@/lib/adminAuth'
import { loadSeasonIndex } from '@/lib/seasonItems'
import { adminItem } from './adminItem'

export const dynamic = 'force-dynamic'

/*
 * Admin CRUD for ShopItem rows (the admin panel's cosmetics tab). Admin only,
 * role re-read from the database by requireAdmin().
 *   GET   every item, active or not, each with its season (adminItem.ts)
 *   POST  create an item from a multipart form (features/admin/CosmeticFormModal)
 * Edit and delete are in [id]/route.ts; "delete" only sets isActive = false,
 * because inventories, battle-pass rewards and wishlists point at the row.
 *
 * Uploaded art is written to public/cosmetics/ on the server's own disk, not
 * to R2 like player uploads. Next.js only serves public/ files that existed at
 * build time, so on a fresh deploy these images may 404; seeded items use
 * committed art under public/gg/assets instead.
 *
 * Frames, themes and fonts are not drawn from the uploaded image: they are
 * code (components/avatarFrames.tsx, lib/redesign/profileCovers.ts, lib/shopFonts.ts),
 * matched by frameEffect / item name. See AGENTS.md before adding one.
 */

export async function GET() {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const [items, seasons] = await Promise.all([
      prisma.shopItem.findMany({ orderBy: { createdAt: 'desc' } }),
      loadSeasonIndex(),
    ])
    return NextResponse.json(items.map((item) => adminItem(item, seasons)))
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

    const MIME_TO_EXT: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
      'image/svg+xml': 'svg',
    }
    const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5 MB

    function validateImageFile(file: File): string | null {
      if (file.size > MAX_FILE_SIZE) return 'Plik jest za duży (max 5 MB)'
      if (!MIME_TO_EXT[file.type]) return 'Niedozwolony typ pliku'
      return null
    }

    let imageUrl: string | null = null
    const imageFile = form.get('imageFile') as File | null
    if (imageFile && imageFile.size > 0) {
      const fileError = validateImageFile(imageFile)
      if (fileError) return NextResponse.json({ error: fileError }, { status: 400 })
      const ext = MIME_TO_EXT[imageFile.type]
      const filename = `${randomUUID()}.${ext}`
      const buffer = Buffer.from(await imageFile.arrayBuffer())
      const savePath = path.join(process.cwd(), 'public', 'cosmetics', filename)
      await writeFile(savePath, buffer)
      imageUrl = `/cosmetics/${filename}`
    }

    // Handle particle image upload
    const PARTICLE_URL_ALLOWLIST = /^\/cosmetics\/[\w\-.]+$/
    if (particleImageUrl && !PARTICLE_URL_ALLOWLIST.test(particleImageUrl)) {
      return NextResponse.json({ error: 'Niedozwolony adres URL cząsteczki' }, { status: 400 })
    }
    let resolvedParticleImageUrl: string | null = particleImageUrl || null
    const particleFile = form.get('particleFile') as File | null
    if (particleFile && particleFile.size > 0) {
      const fileError = validateImageFile(particleFile)
      if (fileError) return NextResponse.json({ error: fileError }, { status: 400 })
      const ext = MIME_TO_EXT[particleFile.type]
      const filename = `particle_${randomUUID()}.${ext}`
      const buffer = Buffer.from(await particleFile.arrayBuffer())
      const savePath = path.join(process.cwd(), 'public', 'cosmetics', filename)
      await writeFile(savePath, buffer)
      resolvedParticleImageUrl = `/cosmetics/${filename}`
    }

    const item = await prisma.shopItem.create({
      data: { name, description, icon, imageUrl, category, itemType, rarity, isPermanent, isLimitedEdition, limitedUntil, price, currency, requiresItemId, isDailyFree, isActive, particleColor: particleColor || null, particleImageUrl: resolvedParticleImageUrl, titleEffect: titleEffect || null },
    })

    return NextResponse.json(adminItem(item, await loadSeasonIndex()))
  } catch (err) {
    console.error('[admin cosmetics POST]', err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
