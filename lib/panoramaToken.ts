/**
 * Opaque references to a panorama image.
 *
 * ── The problem ────────────────────────────────────────────────────────────
 * Eksploruj publishes every placed panorama on the floor plan with its exact
 * `x`/`y` — that is the whole feature. A game round used to hand the client
 * `{ id, panoramaPath }`, so anyone mid-round could read `/panoramas/pano_42.jpg`
 * out of the network tab, find the Eksploruj pin serving that same file, and
 * read the answer off the map. Two features that are meant to be separate were
 * joined by a shared identifier.
 *
 * ── Why encrypted, not merely signed ───────────────────────────────────────
 * The obvious build is an HMAC over a base64 payload. That is wrong here, and
 * wrong in a way that looks right: base64 is an encoding, not a secret, so
 * `atob(token.split('.')[0])` hands the reader `42.1788308084` and the leak is
 * exactly as wide as it was. The payload has to be unreadable, so it is
 * AES-256-GCM: the id and its expiry are ciphertext, and GCM's tag does the
 * authenticating that the HMAC would have done.
 *
 * The random IV is also the nonce. Without one the token would be a stable
 * function of the panorama, and two rounds sharing a URL would tell a player
 * they are looking at the same place — a quieter version of the same leak.
 *
 * ── What this does NOT defend ──────────────────────────────────────────────
 * A player can still open the round image and recognise the room by clicking
 * through Eksploruj. Nothing in a URL scheme can prevent that, and it is barely
 * cheating — Eksploruj exists to teach people the building. What is closed is
 * the exact, zero-effort lookup: filename to coordinates.
 *
 * Tokens are bearer credentials by design, so the logged-out guest game can use
 * the same route. They are short-lived and decrypt to nothing but an id.
 */

import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

/**
 * Long enough that a versus lobby can idle between rounds, short enough that a
 * shared link goes stale.
 */
const TTL_SECONDS = 6 * 60 * 60

/** AES-GCM standard: 96-bit IV, 128-bit tag. */
const IV_BYTES = 12
const TAG_BYTES = 16

let cachedKey: Buffer | null = null

function key(): Buffer {
  if (cachedKey) return cachedKey
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  if (secret) {
    // AES-256 needs exactly 32 bytes and AUTH_SECRET is an arbitrary string.
    // A plain hash is the right derivation here: the input is already a
    // high-entropy secret, so there is no password to stretch.
    cachedKey = createHash('sha256').update(secret).digest()
    return cachedKey
  }
  // NextAuth already refuses to run in production without a secret, so this is
  // a development box. A per-process key keeps the game playable; it simply
  // means tokens do not survive a restart.
  console.warn('[panoramaToken] AUTH_SECRET is not set — using a per-process key')
  cachedKey = randomBytes(32)
  return cachedKey
}

/** Mint a reference to one panorama, valid for a few hours. */
export function signPanoramaToken(panoramaId: number): string {
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  const body = `${panoramaId}.${Math.floor(Date.now() / 1000) + TTL_SECONDS}`
  const ciphertext = Buffer.concat([cipher.update(body, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64url')
}

/** The panorama id inside a token, or null if it is forged, malformed or stale. */
export function readPanoramaToken(token: string): number | null {
  let raw: Buffer
  try {
    raw = Buffer.from(token, 'base64url')
  } catch {
    return null
  }
  if (raw.length <= IV_BYTES + TAG_BYTES) return null

  let body: string
  try {
    const decipher = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, IV_BYTES))
    decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES))
    body = Buffer.concat([
      decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)),
      // Throws when the tag does not match, which is the authentication check.
      decipher.final(),
    ]).toString('utf8')
  } catch {
    return null
  }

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
