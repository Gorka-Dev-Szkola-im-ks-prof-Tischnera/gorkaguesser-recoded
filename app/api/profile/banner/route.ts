import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { MAX_AVATAR_SIZE_BYTES, ALLOWED_IMAGE_TYPES } from '@/lib/constants'
import sharp from 'sharp'
import { uploadFile } from '@/lib/s3'
import { hasBannerUnlock } from '@/lib/unlocks'
import { coverKey, rememberCover } from '../cover'

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    // The banner itself is a paid unlock ("Odblokowanie banera"). The profile
    // UI only hides the button, so a direct POST used to set a banner for free.
    if (!(await hasBannerUnlock(parseInt(session.user.id)))) {
      return NextResponse.json(
        { error: 'Najpierw odblokuj baner: przedmiot "Odblokowanie banera" w sklepie' },
        { status: 403 },
      )
    }

    const formData = await request.formData()
    const file = formData.get('banner') as File | null

    if (!file) return NextResponse.json({ error: 'Brak pliku' }, { status: 400 })
    if (file.size > MAX_AVATAR_SIZE_BYTES) return NextResponse.json({ error: 'Plik za duży (max 5MB)' }, { status: 400 })
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return NextResponse.json({ error: 'Nieobsługiwany format (JPG, PNG, GIF, WebP)' }, { status: 400 })
    }

    const bytes = await file.arrayBuffer()
    let buffer = Buffer.from(bytes)

    // Validate actual image bytes, and take the format from them rather than
    // from the client-declared `file.type`: an animated GIF or WebP uploaded
    // as image/webp used to skip the paid "Animowany ..." item check, because
    // browsers sniff the real format and animate it anyway.
    let detectedType: string
    let animated: boolean
    try {
      const { format, pages } = await sharp(buffer, { animated: true }).metadata()
      const byFormat: Record<string, string> = { jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp' }
      if (!format || !byFormat[format]) {
        return NextResponse.json({ error: 'Nieobsługiwany format (JPG, PNG, GIF, WebP)' }, { status: 400 })
      }
      detectedType = byFormat[format]
      animated = format === 'gif' || (pages ?? 1) > 1
    } catch {
      return NextResponse.json({ error: 'Nieprawidłowy plik obrazu' }, { status: 400 })
    }

    // GIF or any animated image requires ownership of the paid item
    if (animated) {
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

    // Server-side crop for animated GIFs (canvas cannot preserve animation)
    if (detectedType === 'image/gif') {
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
            .resize(1400, 350, { fit: 'fill' })
            .gif()
            .toBuffer())
        }
      }
    }

    const blurBg = formData.get('blurBg') === 'true'
    // Which part of it is in view. A new picture never inherits the place of the old one.
    const y = parseFloat(String(formData.get('bannerY')))
    const bannerY = y >= 0 && y <= 100 ? Math.round(y) : 50

    const MIME_TO_EXT: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/gif': 'gif',
      'image/webp': 'webp',
    }
    const ext = MIME_TO_EXT[detectedType] ?? 'jpg'
    const userId = parseInt(session.user.id)
    const before = await prisma.user.findUnique({ where: { id: userId }, select: { bannerUrl: true } })
    const bannerUrl = await uploadFile(coverKey(userId, ext), buffer, detectedType)
    await prisma.user.update({
      where: { id: userId },
      data: { bannerUrl, bannerBlurBg: blurBg, bannerY },
    })
    rememberCover(userId, before?.bannerUrl)

    return NextResponse.json({ bannerUrl, bannerBlurBg: blurBg, bannerY })
  } catch (err) {
    console.error('[banner upload]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
