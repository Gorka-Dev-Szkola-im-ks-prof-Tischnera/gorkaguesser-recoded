import { NextResponse, type NextRequest } from 'next/server'
import { createReadStream } from 'node:fs'
import { Readable } from 'node:stream'
import { prisma } from '@/lib/prisma'
import { requireAdminOrMod } from '@/lib/adminAuth'
import { panoramaSource, panoramaVariantFile } from '@/app/api/game/panorama/_lib/variants'

export const dynamic = 'force-dynamic'

/**
 * The 2048 px copy of any panorama, for the editors: the arrow placement in
 * "Połączenia" (HotspotEditor) only needs to see where a door is, and loading
 * the 11904 px original there cost a few seconds and a few hundred MB of GPU
 * memory per panorama. Any panorama, active or not, since the tool can show
 * every placed one; admins and moderators only.
 *
 * The same disk cache and resize lane as the game and Eksploruj
 * (app/api/game/panorama/_lib/variants.ts). When the lane is busy it
 * redirects to the original: an editor is on a computer, and waiting for it
 * beats an error.
 */
const EDITOR_WIDTH = 2048
const EDITOR_QUEUE = 6

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdminOrMod())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params
  const panoramaId = Number(id)
  if (!Number.isInteger(panoramaId) || panoramaId <= 0) return NextResponse.json({ error: 'Bad id' }, { status: 400 })

  const panorama = await prisma.panorama.findUnique({ where: { id: panoramaId }, select: { panoramaPath: true } })
  if (!panorama) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const source = panoramaSource(panorama.panoramaPath)
  if (!source) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const file = await panoramaVariantFile(source, EDITOR_WIDTH, { queueLimit: EDITOR_QUEUE })
  if (!file) {
    return new NextResponse(null, {
      status: 307,
      headers: {
        Location: source.kind === 'url' ? source.url : `/${panorama.panoramaPath.replace(/^\/+/, '')}`,
        'Cache-Control': 'no-store',
      },
    })
  }
  return new NextResponse(Readable.toWeb(createReadStream(file)) as unknown as ReadableStream, {
    // Private: behind a staff session. Short, so a re-uploaded photo shows soon.
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600' },
  })
}
