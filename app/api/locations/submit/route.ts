import { NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { hasFloor } from '@/lib/mapCoverage'
import { uploadPanorama } from '@/lib/s3'
import { createRateLimitStore, checkRateLimit } from '@/lib/rateLimit'

// Real panoramas are about 1.5-3 MB. 20 MB leaves room for a phone export
// without letting a few parallel uploads fill the 256 MB heap.
const MAX_PANORAMA_SIZE_BYTES = 20 * 1024 * 1024
const ALLOWED_PANORAMA_TYPES = ['image/jpeg', 'image/png', 'image/webp']

// Every upload goes straight to the public R2 bucket (and the project's bill)
// before anyone has looked at it, so cap how much one account can push.
const submitRate = createRateLimitStore()
const SUBMITS_PER_DAY = 5
const MAX_PENDING_PER_USER = 5

const metaSchema = z.object({
  name: z.string().min(1).max(100),
  building: z.enum(['WF-1', 'WF-2']),
  floor: z.number().int().min(1).max(5),
  x: z.number().finite(),
  y: z.number().finite(),
  notes: z.string().max(500).optional(),
}).refine((p) => hasFloor(p.building, p.floor), { message: 'Ten budynek nie ma takiego piętra' })

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const uploaderId = parseInt(session.user.id)
  if (!checkRateLimit(submitRate, `u:${uploaderId}`, SUBMITS_PER_DAY, 24 * 60 * 60 * 1000)) {
    return NextResponse.json({ error: 'Limit zgłoszeń na dziś wyczerpany' }, { status: 429 })
  }

  try {
    const pending = await prisma.panorama.count({ where: { uploadedById: uploaderId, status: 'pending' } })
    if (pending >= MAX_PENDING_PER_USER) {
      return NextResponse.json({ error: 'Masz już za dużo zgłoszeń czekających na moderację' }, { status: 429 })
    }

    const formData = await request.formData()
    const file = formData.get('panorama') as File | null
    const metaRaw = formData.get('meta') as string | null

    if (!file || !metaRaw) return NextResponse.json({ error: 'Brak pliku lub metadanych' }, { status: 400 })

    if (file.size > MAX_PANORAMA_SIZE_BYTES) {
      return NextResponse.json({ error: 'Plik za duży (max 20 MB)' }, { status: 400 })
    }
    if (!ALLOWED_PANORAMA_TYPES.includes(file.type)) {
      return NextResponse.json({ error: 'Nieobsługiwany format (JPG, PNG, WebP)' }, { status: 400 })
    }

    const meta = metaSchema.safeParse(JSON.parse(metaRaw))
    if (!meta.success) return NextResponse.json({ error: meta.error.issues[0].message }, { status: 400 })

    const MIME_TO_EXT: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    }
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // `file.type` is whatever the client declared. Read the real format from
    // the header (metadata() parses headers only, it does not decode pixels)
    // and require an actual 2:1 equirectangular image, so arbitrary bytes
    // cannot be parked on the public bucket labelled as a JPEG.
    let detected: string | undefined
    try {
      const metadata = await sharp(buffer).metadata()
      const { format, width, height } = metadata
      const ratio = width && height ? width / height : 0
      if (!format || !width || !height || ratio < 1.9 || ratio > 2.1) {
        return NextResponse.json({ error: 'To nie jest panorama 2:1' }, { status: 400 })
      }
      detected = format === 'jpeg' ? 'image/jpeg' : format === 'png' ? 'image/png' : format === 'webp' ? 'image/webp' : undefined
    } catch {
      return NextResponse.json({ error: 'Nieprawidłowy plik obrazu' }, { status: 400 })
    }
    if (!detected) {
      return NextResponse.json({ error: 'Nieobsługiwany format (JPG, PNG, WebP)' }, { status: 400 })
    }

    const ext = MIME_TO_EXT[detected] ?? 'jpg'
    // Random, not a timestamp: the object is public from the moment it lands.
    const filename = `panorama-${randomUUID()}.${ext}`
    const panoramaPath = await uploadPanorama(buffer, filename, detected)

    const { notes, ...rest } = meta.data
    const panorama = await prisma.panorama.create({
      data: {
        ...rest,
        panoramaPath,
        status: 'pending',
        isActive: false,
        uploadedById: uploaderId,
        ...(notes ? { notes } : {}),
      },
      select: { id: true, status: true },
    })
    // Not the whole row: the uploader does not need the public object URL of
    // an unmoderated file handed back to them.
    return NextResponse.json(panorama, { status: 201 })
  } catch (err) {
    console.error('[location upload]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
