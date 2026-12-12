import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { isPanoramaVariantWidth } from '@/features/game/panoramaVariant'
import { readVersusPreloadTicket, versusPreloadKey } from '@/lib/versusPreload'
import { panoramaBytes, panoramaSource } from '../_lib/variants'
import { preloadKey, sealPanorama } from '../_lib/seal'

export const dynamic = 'force-dynamic'

/*
 * The next solo round's panorama, downloaded early but sealed.
 *
 *   POST { sessionId, w? }   the next round's image, encrypted (_lib/seal.ts).
 *                            Allowed once the current round is answered.
 *                            Does NOT hand the round out: the server clock
 *                            (GameSession.roundHandedOutAt) is untouched.
 *   GET  ?sessionId=         the key for it, only once /api/game/round has
 *                            handed that round out and so started its clock.
 *
 * The client calls POST while the player reads the result screen and GET
 * right after /api/game/round, then decrypts and feeds the bytes straight to
 * the viewer (features/game/panoramaPreload.ts). A client that never asks for
 * the key has downloaded noise; a client that asks early gets a 409. Either
 * way the clock still starts when the round is handed out, exactly as it does
 * without a preload, and the image appears a few seconds sooner.
 *
 * Versus uses the same POST with a ticket instead of a session:
 *
 *   POST { ticket, w? }      the round's image, encrypted. The ticket comes
 *                            with `round_results` and says, as ciphertext,
 *                            which panorama and round (lib/versusPreload.ts);
 *                            the key comes with that round's `game_started`,
 *                            over the socket, so there is no GET for it here.
 */

const widthSchema = z.number().int().refine(isPanoramaVariantWidth).nullable().optional()
const postSchema = z.union([
  z.object({ sessionId: z.number().int().positive(), w: widthSchema }),
  z.object({ ticket: z.string().min(1).max(256), w: widthSchema }),
])

const noStore = { 'Cache-Control': 'private, no-store' }

async function loadSession(sessionId: number, userId: number) {
  const s = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    select: {
      userId: true,
      status: true,
      panoramaIds: true,
      createdAt: true,
      roundHandedOutAt: true,
      rounds: { select: { completedAt: true } },
    },
  })
  if (!s || s.userId !== userId || s.status !== 'active') return null
  const ids: number[] = JSON.parse(s.panoramaIds)
  const answered = s.rounds.length
  const lastDoneAt = s.rounds.reduce((latest, r) => (r.completedAt > latest ? r.completedAt : latest), s.createdAt)
  return {
    answered,
    roundNumber: answered + 1,
    panoramaId: ids[answered] as number | undefined,
    handedOut: answered > 0 && s.roundHandedOutAt !== null && s.roundHandedOutAt > lastDoneAt,
  }
}

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStore })

  const parsed = postSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400, headers: noStore })
  if ('ticket' in parsed.data) return versusPreload(parsed.data.ticket, parsed.data.w ?? null)
  const { sessionId, w } = parsed.data

  try {
    const s = await loadSession(sessionId, parseInt(session.user.id))
    if (!s) return NextResponse.json({ error: 'Session not found' }, { status: 404, headers: noStore })
    // Round 1 comes with /api/game/start; only rounds 2+ are preloaded, and
    // only once the round before them is answered.
    if (s.answered < 1 || !s.panoramaId) {
      return NextResponse.json({ error: 'Nothing to preload' }, { status: 409, headers: noStore })
    }

    const panorama = await prisma.panorama.findUnique({ where: { id: s.panoramaId }, select: { panoramaPath: true } })
    const source = panorama ? panoramaSource(panorama.panoramaPath) : null
    if (!source) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: noStore })

    const bytes = await panoramaBytes(source, w ?? null)
    if (!bytes) return NextResponse.json({ error: 'Unavailable' }, { status: 503, headers: noStore })

    const sealed = sealPanorama(bytes, preloadKey(sessionId, s.roundNumber, s.panoramaId))
    return new NextResponse(new Uint8Array(sealed), {
      headers: { ...noStore, 'Content-Type': 'application/octet-stream', 'X-GG-Round': String(s.roundNumber) },
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500, headers: noStore })
  }
}

async function versusPreload(ticket: string, w: Parameters<typeof panoramaBytes>[1]) {
  const grant = readVersusPreloadTicket(ticket)
  if (!grant) return NextResponse.json({ error: 'Invalid ticket' }, { status: 403, headers: noStore })
  try {
    const panorama = await prisma.panorama.findUnique({ where: { id: grant.panoramaId }, select: { panoramaPath: true } })
    const source = panorama ? panoramaSource(panorama.panoramaPath) : null
    if (!source) return NextResponse.json({ error: 'Not found' }, { status: 404, headers: noStore })

    const bytes = await panoramaBytes(source, w)
    if (!bytes) return NextResponse.json({ error: 'Unavailable' }, { status: 503, headers: noStore })

    const sealed = sealPanorama(bytes, versusPreloadKey(grant.nonce))
    return new NextResponse(new Uint8Array(sealed), {
      headers: { ...noStore, 'Content-Type': 'application/octet-stream', 'X-GG-Round': String(grant.round) },
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500, headers: noStore })
  }
}

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStore })

  const sessionId = Number(request.nextUrl.searchParams.get('sessionId'))
  if (!Number.isInteger(sessionId) || sessionId <= 0) {
    return NextResponse.json({ error: 'Bad request' }, { status: 400, headers: noStore })
  }

  try {
    const s = await loadSession(sessionId, parseInt(session.user.id))
    if (!s || !s.panoramaId) return NextResponse.json({ error: 'Session not found' }, { status: 404, headers: noStore })
    // The whole point: no key before the round's clock is running.
    if (!s.handedOut) return NextResponse.json({ error: 'Round not started' }, { status: 409, headers: noStore })
    return NextResponse.json(
      { k: preloadKey(sessionId, s.roundNumber, s.panoramaId).toString('base64url'), round: s.roundNumber },
      { headers: noStore },
    )
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500, headers: noStore })
  }
}
