import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { MAX_AVATAR_SIZE_BYTES, ALLOWED_IMAGE_TYPES } from '@/lib/constants'
import sharp from 'sharp'
import { uploadFile } from '@/lib/s3'

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const formData = await request.formData()
    const file = formData.get('avatar') as File | null

    if (!file) return NextResponse.json({ error: 'Brak pliku' }, { status: 400 })
    if (file.size > MAX_AVATAR_SIZE_BYTES) return NextResponse.json({ error: 'Plik za duży (max 5MB)' }, { status: 400 })
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return NextResponse.json({ error: 'Nieobsługiwany format (JPG, PNG, GIF, WebP)' }, { status: 400 })
    }

    // GIF requires ownership of the "Animowany avatar" item
    if (file.type === 'image/gif') {
      const userId = parseInt(session.user.id)
      const gifItem = await prisma.shopItem.findFirst({ where: { name: 'Animowany avatar' } })
      if (gifItem) {
        const inv = await prisma.userInventory.findUnique({
          where: { userId_itemId: { userId, itemId: gifItem.id } },
        })
        if (!inv) {
          return NextResponse.json({ error: 'Potrzebujesz przedmiotu "Animowany avatar" aby ustawić GIF' }, { status: 403 })
        }
      }
    }

    const bytes = await file.arrayBuffer()
    let buffer = Buffer.from(bytes)

    // Validate actual image bytes
    try {
      await sharp(buffer).metadata()
    } catch {
      return NextResponse.json({ error: 'Nieprawidłowy plik obrazu' }, { status: 400 })
    }

    // Server-side crop for animated GIFs (canvas cannot preserve animation)
    if (file.type === 'image/gif') {
      const cropXStr = formData.get('cropX') as string | null
      const cropYStr = formData.get('cropY') as string | null
      const cropWStr = formData.get('cropW') as string | null
      const cropHStr = formData.get('cropH') as string | null
      if (cropXStr && cropYStr && cropWStr && cropHStr) {
        const cropX = Math.round(parseFloat(cropXStr))
        const cropY = Math.round(parseFloat(cropYStr))
        const cropW = Math.round(parseFloat(cropWStr))
        const cropH = Math.round(parseFloat(cropHStr))
        if (cropX >= 0 && cropY >= 0 && cropW > 0 && cropH > 0) {
          buffer = Buffer.from(await sharp(buffer, { animated: true })
            .extract({ left: cropX, top: cropY, width: cropW, height: cropH })
            .resize(256, 256, { fit: 'fill' })
            .gif()
            .toBuffer())
        }
      }
    }

    const MIME_TO_EXT: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/gif': 'gif',
      'image/webp': 'webp',
    }
    const ext = MIME_TO_EXT[file.type] ?? 'jpg'
    const key = `avatars/avatar-${session.user.id}-${Date.now()}.${ext}`
    const avatarUrl = await uploadFile(key, buffer, file.type)
    await prisma.user.update({
      where: { id: parseInt(session.user.id) },
      data: { avatarUrl },
    })

    return NextResponse.json({ avatarUrl })
  } catch (err) {
    console.error('[avatar upload]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
