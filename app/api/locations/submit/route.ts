import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { uploadPanorama } from '@/lib/s3'

const MAX_PANORAMA_SIZE_BYTES = 50 * 1024 * 1024 // 50 MB
const ALLOWED_PANORAMA_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const metaSchema = z.object({
  name: z.string().min(1).max(100),
  building: z.enum(['WF-1', 'WF-2']),
  floor: z.number().int().min(1).max(5),
  x: z.number().finite(),
  y: z.number().finite(),
  notes: z.string().max(500).optional(),
})

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const formData = await request.formData()
    const file = formData.get('panorama') as File | null
    const metaRaw = formData.get('meta') as string | null

    if (!file || !metaRaw) return NextResponse.json({ error: 'Brak pliku lub metadanych' }, { status: 400 })

    if (file.size > MAX_PANORAMA_SIZE_BYTES) {
      return NextResponse.json({ error: 'Plik za duży (max 50 MB)' }, { status: 400 })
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
    const ext = MIME_TO_EXT[file.type] ?? 'jpg'
    const filename = `panorama-${Date.now()}.${ext}`
    const panoramaPath = await uploadPanorama(buffer, filename, file.type)

    const { notes, ...rest } = meta.data
    const panorama = await prisma.panorama.create({
      data: {
        ...rest,
        panoramaPath,
        status: 'pending',
        isActive: false,
        uploadedById: parseInt(session.user.id),
        ...(notes ? { notes } : {}),
      },
    })
    return NextResponse.json(panorama, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
