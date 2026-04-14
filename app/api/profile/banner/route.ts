import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { MAX_AVATAR_SIZE_BYTES, ALLOWED_IMAGE_TYPES } from '@/lib/constants'
import { writeFile, mkdir } from 'fs/promises'
import path from 'path'
import sharp from 'sharp'

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const formData = await request.formData()
    const file = formData.get('banner') as File | null

    if (!file) return NextResponse.json({ error: 'Brak pliku' }, { status: 400 })
    if (file.size > MAX_AVATAR_SIZE_BYTES) return NextResponse.json({ error: 'Plik za duży (max 5MB)' }, { status: 400 })
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return NextResponse.json({ error: 'Nieobsługiwany format (JPG, PNG, GIF, WebP)' }, { status: 400 })
    }

    // GIF requires ownership of the "Animowany baner" item
    if (file.type === 'image/gif') {
      const userId = parseInt(session.user.id)
      const gifItem = await prisma.shopItem.findFirst({ where: { name: 'Animowany baner' } })
      if (gifItem) {
        const inv = await prisma.userInventory.findUnique({
          where: { userId_itemId: { userId, itemId: gifItem.id } },
        })
        if (!inv) {
          return NextResponse.json({ error: 'Potrzebujesz przedmiotu "Animowany baner" aby ustawić animowany baner' }, { status: 403 })
        }
      }
    }

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Validate actual image bytes — sharp throws if the file is not a real image
    try {
      await sharp(buffer).metadata()
    } catch {
      return NextResponse.json({ error: 'Nieprawidłowy plik obrazu' }, { status: 400 })
    }

    const ext = file.name.split('.').pop()?.toLowerCase() ?? 'jpg'
    const filename = `banner-${session.user.id}-${Date.now()}.${ext}`
    const uploadsDir = path.join(process.cwd(), 'public', 'banners', 'users')
    await mkdir(uploadsDir, { recursive: true })
    await writeFile(path.join(uploadsDir, filename), buffer)

    const bannerUrl = `/banners/users/${filename}`
    await prisma.user.update({
      where: { id: parseInt(session.user.id) },
      data: { bannerUrl },
    })

    return NextResponse.json({ bannerUrl })
  } catch (err) {
    console.error('[banner upload]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
