import { createReadStream } from 'node:fs'
import { Readable } from 'node:stream'
import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { panoramaSource, panoramaVariantFile } from '@/app/api/game/panorama/_lib/variants'
import { FLOORS } from '@/lib/constants'
import { prisma } from '@/lib/prisma'
import { checkRateLimit, clientIp, createRateLimitStore } from '@/lib/rateLimit'
import { drawPlaces, readTicket } from '../../_lib/quiz'

/**
 * The quiz on the wall of the sign-in screen (app/(auth)/_lib/quiz.ts). Public like /login itself: a ticket stands for one place for a few
 * hours, and an answer earns nothing. The guest game gives away more about a place than this does.
 */
export const dynamic = 'force-dynamic'

/** The strip of the wall is at most about 1400 px of a panorama wide, and a phone with three pixels to one needs 1800. */
const WIDTH = 2048
/** A place waits behind two others that are being scaled, not longer: rounds of the game use the same lane. */
const QUEUE_LIMIT = 2

export async function GET(request: NextRequest) {
  const place = readTicket(request.nextUrl.searchParams.get('t') ?? '')
  if (!place) return NextResponse.json({ error: 'Nieprawidłowy odnośnik' }, { status: 403 })

  const row = await prisma.panorama.findFirst({ where: { id: place.id, isActive: true }, select: { panoramaPath: true } })
  const source = row && panoramaSource(row.panoramaPath)
  if (!source) return NextResponse.json({ error: 'Nie ma takiego miejsca' }, { status: 404 })

  // Never the original instead of the copy, unlike in a round: it is 12 000 px wide, far too much for a decoration.
  const file = await panoramaVariantFile(source, WIDTH, { queueLimit: QUEUE_LIMIT })
  if (!file) return NextResponse.json({ error: 'Za chwilę' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })

  // No Content-Length, as in the game: the size of the file would name the place.
  return new NextResponse(Readable.toWeb(createReadStream(file)) as unknown as ReadableStream, {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=21600, no-transform' },
  })
}

/** A whole class may sit behind one address, and an answer takes at least two seconds. */
const PER_MINUTE = 240
const answers = createRateLimitStore()
const BODY = z.object({ ticket: z.string().max(200), floor: z.number().int().min(1).max(FLOORS.length) })

/** The guess in, the right floor out, and the place after next, so the quiz never runs dry. */
export async function POST(request: NextRequest) {
  if (!checkRateLimit(answers, clientIp(request.headers), PER_MINUTE, 60_000)) {
    return NextResponse.json({ error: 'Za szybko. Chwila przerwy.' }, { status: 429 })
  }
  const body = BODY.safeParse(await request.json().catch(() => null))
  const place = body.success ? readTicket(body.data.ticket) : null
  if (!body.success || !place) return NextResponse.json({ error: 'Nieprawidłowe dane' }, { status: 400 })

  const [next] = await drawPlaces(1)
  return NextResponse.json({ right: body.data.floor === place.floor, floor: place.floor, next: next ?? null })
}
