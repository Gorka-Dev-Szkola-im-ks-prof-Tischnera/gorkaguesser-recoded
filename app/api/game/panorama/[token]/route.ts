import { NextResponse, type NextRequest } from 'next/server'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { prisma } from '@/lib/prisma'
import { readPanoramaToken } from '@/lib/panoramaToken'
import { panoramaSource, panoramaVariantFile, parseVariantWidth } from '../_lib/variants'

export const dynamic = 'force-dynamic'

/**
 * The panorama for one round, behind an opaque reference.
 *
 * See `lib/panoramaToken.ts` for why this route exists at all: serving the round
 * image from its real path made Eksploruj an answer key, because both surfaces
 * named the same file. The token carries a signed panorama id and nothing else,
 * so the client can render the sphere without ever learning which panorama it is.
 *
 * Not auth-gated, deliberately: the logged-out guest game plays through the
 * same route, and the signature is what grants access. A token is a bearer
 * credential for one image for a few hours; that is a strictly smaller grant
 * than the public file path it replaces.
 *
 * ── Sizes ──────────────────────────────────────────────────────────────────
 * `?w=640|2048|4096` serves a scaled copy (features/game/panoramaVariant.ts
 * lists the widths and says who asks for which). Any other value is a 400, so
 * the disk cache holds three files per panorama at most. Copies are made by
 * `_lib/variants.ts`, one at a time and once per box; when that lane is busy
 * the original is served instead, so a slow resize never blocks a round.
 *
 * ── Streaming, not buffering ───────────────────────────────────────────────
 * These are 11904x5952 equirectangular JPEGs, about 1.5 MB each. Reading one
 * into a Buffer to hand to NextResponse would put the whole file on the heap of
 * the process that also runs socket.io, five times a game. `createReadStream`
 * keeps it to a 64 KB window. Scaled copies are streamed from the disk cache
 * the same way.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params

  const width = parseVariantWidth(req.nextUrl.searchParams.get('w'))
  if (width === 'invalid') {
    return NextResponse.json({ error: 'Nieobsługiwana szerokość' }, { status: 400 })
  }

  const panoramaId = readPanoramaToken(token)
  if (panoramaId === null) {
    return NextResponse.json({ error: 'Nieprawidłowy odnośnik' }, { status: 403 })
  }

  const panorama = await prisma.panorama.findUnique({
    where: { id: panoramaId },
    select: { panoramaPath: true },
  })
  if (!panorama) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Per-URL caching, so re-opening the sphere inside a round is free while a
  // new round (a new token) still fetches. Private: a token is per-player.
  // `?w=` is part of the URL, so each size is cached on its own.
  const headers: Record<string, string> = {
    'Content-Type': 'image/jpeg',
    // no-transform stops Cloudflare Polish recompressing the sphere, matching
    // what next.config.ts sets on /panoramas/:path*.
    'Cache-Control': 'private, max-age=21600, no-transform',
  }

  // `panoramaPath` is admin-written: a row holding "../../etc/passwd" resolves
  // to null here and never touches disk.
  const source = panoramaSource(panorama.panoramaPath)
  if (!source) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // No Content-Length, on any branch: each panorama has a distinct byte
  // size, so the header alone identified the round's panorama (and its
  // Eksploruj coordinates) without downloading a byte. The response is
  // streamed chunked instead. This does not stop hashing the body; it only
  // removes the zero-effort lookup.
  if (width !== null) {
    const file = await panoramaVariantFile(source, width)
    if (file) {
      return new NextResponse(Readable.toWeb(createReadStream(file)) as unknown as ReadableStream, { headers })
    }
    // Busy or failed: fall through to the original.
  }

  if (source.kind === 'url') {
    const upstream = await fetch(source.url)
    if (!upstream.ok || !upstream.body) {
      return NextResponse.json({ error: 'Upstream unavailable' }, { status: 502 })
    }
    return new NextResponse(upstream.body, { headers })
  }

  try {
    await stat(source.file)
  } catch {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  return new NextResponse(
    Readable.toWeb(createReadStream(source.file)) as unknown as ReadableStream,
    { headers },
  )
}
