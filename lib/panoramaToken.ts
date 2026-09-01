/**
 * Opaque, signed references to a panorama image.
 *
 * ── The problem ────────────────────────────────────────────────────────────
 * Eksploruj publishes every placed panorama on the floor plan with its exact
 * `x`/`y` — that is the whole feature. A game round used to hand the client
 * `{ id, panoramaPath }`, so anyone mid-round could read `/panoramas/pano_42.jpg`
 * out of the network tab, find the pin serving that same file in Eksploruj, and
 * read the answer off the map. Two features that are meant to be separate were
 * joined by a shared identifier.
 *
 * ── The fix ────────────────────────────────────────────────────────────────
 * The client never needs the identity. `POST /api/game/guess` keys on
 * `sessionId + roundNumber`, and `panorama.id` was only ever a React key. So the
 * round gets a signed blob instead: the panorama id travels inside an HMAC that
 * only the server can read, and the image arrives from
 * `/api/game/panorama/<token>`.
 *
 * The `nonce` is not decoration. Without it the token would be a stable function
 * of the panorama, and two rounds showing the same URL would tell a player they
 * are looking at the same place — a weaker version of the leak this exists to
 * close.
 *
 * ── What this does NOT defend ──────────────────────────────────────────────
 * A player can still open the round image, then click through Eksploruj and
 * recognise the room by eye. Nothing in a URL scheme can prevent that, and it is
 * not really cheating — Eksploruj exists to teach people the building. What is
 * closed is the exact, zero-effort lookup: filename to coordinates.
 *
 * Tokens are bearer credentials by design, so that the logged-out guest game can
 * use the same route. They are short-lived and carry nothing but an id.
 */

import { createHmac, timingSafeEqual, randomBytes } from 'node:crypto'

/**
 * Long enough that a versus lobby can idle between rounds, short enough that a
 * shared link goes stale.
 */
const TTL_SECONDS = 6 * 60 * 60

let cachedKey: Buffer | null = null

function key(): Buffer {
  if (cachedKey) return cachedKey
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  if (secret) {
    cachedKey = Buffer.from(secret, 'utf8')
    return cachedKey
  }
  // NextAuth already refuses to run in production without a secret, so this is
  // a development box. A per-process key keeps the game playable; it simply
  // means tokens do not survive a restart.
  console.warn('[panoramaToken] AUTH_SECRET is not set — using a per-process key')
  cachedKey = randomBytes(32)
  return cachedKey
}

function b64url(buf: Buffer): string {
  return buf.toString('base64url')
}

function sign(body: string): string {
  return b64url(createHmac('sha256', key()).update(body).digest())
}

/** Mint a reference to one panorama, valid for a few hours. */
export function signPanoramaToken(panoramaId: number): string {
  const body = `${panoramaId}.${Math.floor(Date.now() / 1000) + TTL_SECONDS}.${randomBytes(6).toString('hex')}`
  const payload = b64url(Buffer.from(body, 'utf8'))
  return `${payload}.${sign(body)}`
}

/** The panorama id inside a token, or null if it is forged, malformed or stale. */
export function readPanoramaToken(token: string): number | null {
  const dot = token.lastIndexOf('.')
  if (dot <= 0) return null

  let body: string
  try {
    body = Buffer.from(token.slice(0, dot), 'base64url').toString('utf8')
  } catch {
    return null
  }

  const expected = Buffer.from(sign(body), 'utf8')
  const given = Buffer.from(token.slice(dot + 1), 'utf8')
  // Length has to match before timingSafeEqual, which throws on a mismatch.
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null

  const [rawId, rawExp] = body.split('.')
  const id = Number(rawId)
  const exp = Number(rawExp)
  if (!Number.isInteger(id) || id <= 0 || !Number.isFinite(exp)) return null
  if (exp * 1000 < Date.now()) return null
  return id
}

/** The URL a client should point the sphere viewer at. */
export function panoramaImageUrl(panoramaId: number): string {
  return `/api/game/panorama/${signPanoramaToken(panoramaId)}`
}
