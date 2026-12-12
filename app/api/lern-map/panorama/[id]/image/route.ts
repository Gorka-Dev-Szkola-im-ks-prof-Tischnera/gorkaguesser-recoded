import { NextResponse, type NextRequest } from 'next/server'
import { createReadStream } from 'node:fs'
import { Readable } from 'node:stream'
import { prisma } from '@/lib/prisma'
import { cachedVariantFile, panoramaSource, panoramaVariantFile, parseVariantWidth } from '@/app/api/game/panorama/_lib/variants'
import { PANORAMA_THUMB_WIDTH, PANORAMA_VARIANT_WIDTHS, type PanoramaVariantWidth } from '@/features/game/panoramaVariant'

export const dynamic = 'force-dynamic'

/**
 * A scaled copy of one Eksploruj 360: `?w=640|2048|4096`.
 *
 * The game has had sized copies since phase 2, behind its opaque round token.
 * Eksploruj names the real file on purpose (see `/api/lern-map`), but a public
 * path or an R2 URL has no `?w=`, so a phone used to download the whole
 * 11904 px sphere at every step of a walk. This is the same disk-cached copy
 * (app/api/game/panorama/_lib/variants.ts: one resize lane, three widths,
 * shrink-on-load), looked up by panorama id instead of a token.
 *
 *   640    the step preview: the page warms it for the 360s an arrow leads
 *          to, so a step can fade in at once and sharpen a moment later
 *   2048   phones on Data Saver, low-density phones
 *   4096   phones and tablets
 *
 * Without `w` it redirects to the original file (a computer with a mouse
 * never asks for a `w`). A `w` request never gets the original: only phones
 * and tablets send one, and the 12k sphere is exactly what they must not
 * download. So:
 *
 *   - The warm-ups (640) wait in a short queue (WARM_QUEUE) and get a 503
 *     when it is full: answering a cheap prefetch with the most expensive
 *     download on the page would be backwards.
 *   - The copy a phone is actually looking at (2048, 4096) may queue longer
 *     (VIEW_QUEUE), ahead of any further warm-ups. One resize takes about a
 *     second, so a crowd after a deploy waits a few seconds instead.
 *   - Past that it gets a smaller copy that is already on disk (2048, then
 *     640), not cached by the browser, so the next visit asks again; with
 *     none, a 503 with Retry-After (the viewer offers "Spróbuj ponownie").
 *
 * The 640 and 2048 copies of every Eksploruj 360 are also made in the
 * background after a deploy (../../../_lib/warmVariants.ts), so the smaller
 * fallback almost always exists.
 *
 * Public, like the rest of Eksploruj (proxy.ts lists `/api/lern-map`). Only a
 * 360 that Eksploruj shows is served. The `v` parameter is the client's hash
 * of the file path, so a re-uploaded photo gets a new URL and the long cache
 * lifetime below never serves a stale copy.
 */
/** Warm-ups waiting in the resize lane, at most. */
const WARM_QUEUE = 2
/** Copies a phone is waiting for, at most. */
const VIEW_QUEUE = 10

const busy = () =>
  NextResponse.json({ error: 'Busy' }, { status: 503, headers: { 'Retry-After': '5', 'Cache-Control': 'no-store' } })

function serveFile(file: string, cache: string): NextResponse {
  return new NextResponse(Readable.toWeb(createReadStream(file)) as unknown as ReadableStream, {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': cache },
  })
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const panoramaId = Number(id)
  if (!Number.isInteger(panoramaId) || panoramaId <= 0) {
    return NextResponse.json({ error: 'Bad id' }, { status: 400 })
  }
  const width = parseVariantWidth(req.nextUrl.searchParams.get('w'))
  if (width === 'invalid') {
    return NextResponse.json({ error: 'Nieobsługiwana szerokość' }, { status: 400 })
  }

  const panorama = await prisma.panorama.findFirst({
    where: { id: panoramaId, isActive: true, showInExplore: true },
    select: { panoramaPath: true },
  })
  if (!panorama) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // `panoramaPath` is admin-written: anything that would step outside
  // public/ resolves to null and never touches the disk.
  const source = panoramaSource(panorama.panoramaPath)
  if (!source) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  // A relative Location for a public file: behind Railway's proxy the request
  // origin is the internal one, and a browser resolves a relative redirect
  // against the URL it actually asked for. Not cached, so the next visit asks
  // for the scaled copy again.
  const original = () =>
    new NextResponse(null, {
      status: 307,
      headers: {
        Location: source.kind === 'url' ? source.url : `/${panorama.panoramaPath.replace(/^\/+/, '')}`,
        'Cache-Control': 'no-store',
      },
    })
  if (width === null) return original()

  const warmUp = width === PANORAMA_THUMB_WIDTH
  const file = await panoramaVariantFile(source, width, { queueLimit: warmUp ? WARM_QUEUE : VIEW_QUEUE })
  // Public and long: the URL carries the width and a hash of the file path.
  // no-transform stops a CDN recompressing the sphere, the same as
  // next.config.ts sets on /panoramas/:path*.
  if (file) return serveFile(file, 'public, max-age=2592000, immutable, no-transform')
  if (warmUp) return busy()

  // The lane is swamped: a smaller copy already made beats a wait or the
  // original. Never stored under this URL, so the next visit asks again.
  const smaller = PANORAMA_VARIANT_WIDTHS.filter((w): w is PanoramaVariantWidth => w < width).reverse()
  for (const w of smaller) {
    const fallback = await cachedVariantFile(source, w)
    if (fallback) return serveFile(fallback, 'no-store, no-transform')
  }
  return busy()
}
