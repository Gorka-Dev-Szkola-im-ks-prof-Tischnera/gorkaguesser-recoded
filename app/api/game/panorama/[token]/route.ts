import { NextResponse } from 'next/server'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { Readable } from 'node:stream'
import path from 'node:path'
import { prisma } from '@/lib/prisma'
import { readPanoramaToken } from '@/lib/panoramaToken'

export const dynamic = 'force-dynamic'

/**
 * The panorama for one round, behind an opaque reference.
 *
 * See `lib/panoramaToken.ts` for why this route exists at all: serving the round
 * image from its real path made Eksploruj an answer key, because both surfaces
 * named the same file. The token carries a signed panorama id and nothing else,
 * so the client can render the sphere without ever learning which panorama it is.
 *
 * Not auth-gated, deliberately — the logged-out guest game plays through the
 * same route, and the signature is what grants access. A token is a bearer
 * credential for one image for a few hours; that is a strictly smaller grant
 * than the public file path it replaces.
 *
 * ── Streaming, not buffering ───────────────────────────────────────────────
 * These are 11904x5952 equirectangular JPEGs, about 1.5 MB each. Reading one
 * into a Buffer to hand to NextResponse would put the whole file on the heap of
 * the process that also runs socket.io, five times a game. `createReadStream`
 * keeps it to a 64 KB window. Nothing here decodes pixels, so `sharp` and the
 * single libvips worker `server.ts` pins are not involved.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params

  const panoramaId = readPanoramaToken(token)
  if (panoramaId === null) {
    return NextResponse.json({ error: 'Nieprawidłowy odnośnik' }, { status: 403 })
  }

  const panorama = await prisma.panorama.findUnique({
    where: { id: panoramaId },
    select: { panoramaPath: true },
  })
  if (!panorama) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // Per-token caching, so re-opening the sphere inside a round is free while a
  // new round (a new token) still fetches. Private: a token is per-player.
  const headers: Record<string, string> = {
    'Content-Type': 'image/jpeg',
    // no-transform stops Cloudflare Polish recompressing the sphere, matching
    // what next.config.ts sets on /panoramas/:path*.
    'Cache-Control': 'private, max-age=21600, no-transform',
  }

  // `panoramaPath` is heterogeneous: seeded rows hold a site-relative path under
  // public/, admin uploads hold an absolute R2 URL. Same split lib/panoramaImage.ts
  // documents — but streamed rather than buffered, since this IS a request path.
  if (/^https?:\/\//i.test(panorama.panoramaPath)) {
    const upstream = await fetch(panorama.panoramaPath)
    if (!upstream.ok || !upstream.body) {
      return NextResponse.json({ error: 'Upstream unavailable' }, { status: 502 })
    }
    // No Content-Length on purpose (see below).
    return new NextResponse(upstream.body, { headers })
  }

  const file = path.join(process.cwd(), 'public', panorama.panoramaPath.replace(/^\/+/, ''))
  // Resolve before touching disk: `panoramaPath` is admin-written, and a row
  // holding "../../etc/passwd" must not be able to read outside public/.
  const publicRoot = path.join(process.cwd(), 'public') + path.sep
  if (!file.startsWith(publicRoot)) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  // Existence check only. The size is deliberately NOT sent as Content-Length:
  // each panorama has a distinct byte size, so the header alone identified the
  // round's panorama (and its Eksploruj coordinates) without downloading a
  // byte. The response is streamed chunked instead. This does not stop hashing
  // the body; it only removes the zero-effort lookup.
  try {
    await stat(file)
  } catch {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  return new NextResponse(
    Readable.toWeb(createReadStream(file)) as unknown as ReadableStream,
    { headers },
  )
}
