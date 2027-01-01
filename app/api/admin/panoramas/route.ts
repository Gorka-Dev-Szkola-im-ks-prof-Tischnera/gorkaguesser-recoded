import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { uploadPanorama } from '@/lib/s3'
import { requireAdmin, requireAdminOrMod } from '@/lib/adminAuth'
import { hasFloor } from '@/lib/mapCoverage'

export async function GET() {
  if (!(await requireAdminOrMod())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const panoramas = await prisma.panorama.findMany({ orderBy: { createdAt: 'desc' } })
    return NextResponse.json(panoramas)
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

const createSchema = z.object({
  name: z.string().min(1).max(100),
  building: z.enum(['WF-1', 'WF-2']).default('WF-1'),
  floor: z.number().int().min(1).max(5),
  x: z.number().finite(),
  y: z.number().finite(),
}).refine((p) => hasFloor(p.building, p.floor), { message: 'Ten budynek nie ma takiego piętra' })

export async function POST(request: Request) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const formData = await request.formData()
    const file = formData.get('panorama') as File | null
    const metaRaw = formData.get('meta') as string | null

    if (!file || !metaRaw) return NextResponse.json({ error: 'Brak pliku lub metadanych' }, { status: 400 })

    const MAX_SIZE = 50 * 1024 * 1024
    const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
    if (file.size > MAX_SIZE) return NextResponse.json({ error: 'Plik za duży (max 50 MB)' }, { status: 400 })
    if (!ALLOWED_TYPES.includes(file.type)) return NextResponse.json({ error: 'Nieobsługiwany format (jpg/png/webp)' }, { status: 400 })

    const meta = createSchema.safeParse(JSON.parse(metaRaw))
    if (!meta.success) return NextResponse.json({ error: meta.error.issues[0].message }, { status: 400 })

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    const ext = file.name.split('.').pop()?.toLowerCase() ?? 'jpg'
    const filename = `panorama-${Date.now()}.${ext}`
    const panoramaPath = await uploadPanorama(buffer, filename, file.type || 'image/jpeg')

    const uploaderId = parseInt(session.user.id)
    const panorama = await prisma.panorama.create({
      data: {
        ...meta.data,
        panoramaPath,
        status: 'approved',
        isActive: true,
        uploadedById: uploaderId,
        reviewedById: uploaderId,
        reviewedAt: new Date(),
      },
    })
    return NextResponse.json(panorama, { status: 201 })
  } catch (err) {
    console.error('[panorama upload]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
