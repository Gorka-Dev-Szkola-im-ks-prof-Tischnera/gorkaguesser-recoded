import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto'

/*
 * The sealed preload of a versus round's panorama.
 *
 * While a room reads a round's results, the server already knows the next
 * round's panorama (room.panoramaIds). So `round_results` carries a ticket
 * for it, each client downloads that image sealed (POST
 * /api/game/panorama/preload { ticket, w }), and `game_started`, which is the
 * moment the shared clock starts, carries the key. Before that the bytes are
 * noise, so the download buys time and never a look.
 *
 * The ticket is the whole state. The socket server keeps its rooms in memory
 * in its own module instance, which the Next route handlers cannot see, so
 * the route reads everything it needs from the ticket: which panorama (as
 * ciphertext, so the ticket names no pin in Eksploruj, see
 * lib/panoramaToken.ts), which round, and the nonce the seal key is derived
 * from. The socket server keeps the same nonce on the room to release the
 * key with `game_started`.
 *
 * Ticket: base64url(iv 12 || tag 16 || AES-256-GCM("v1.<panoramaId>.<round>.<nonce>.<exp>")).
 */

const TICKET_TTL_S = 10 * 60
const IV_BYTES = 12
const TAG_BYTES = 16

type GlobalWithSecret = typeof globalThis & { __ggVersusPreloadSecret?: Buffer }

/**
 * The root secret. Without AUTH_SECRET (a development box) a per-process key
 * still works because it is kept on globalThis: the socket server and the
 * route handlers run in one process but load this module separately.
 */
function rootSecret(): Buffer {
  const g = globalThis as GlobalWithSecret
  if (g.__ggVersusPreloadSecret) return g.__ggVersusPreloadSecret
  const env = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  g.__ggVersusPreloadSecret = env ? createHash('sha256').update(`gg-versus-preload|${env}`).digest() : randomBytes(32)
  return g.__ggVersusPreloadSecret
}

function ticketKey(): Buffer {
  return createHmac('sha256', rootSecret()).update('gg-versus-preload:ticket:v1').digest()
}

/** The seal key for one preload. Derived, so nothing but the nonce is stored. */
export function versusPreloadKey(nonce: string): Buffer {
  return createHmac('sha256', rootSecret()).update(`gg-versus-preload:seal:v1:${nonce}`).digest()
}

export interface VersusPreload {
  panoramaId: number
  round: number
  nonce: string
}

/** A new preload for `round` of a room: the ticket for the clients and the nonce for the room. */
export function mintVersusPreload(panoramaId: number, round: number): VersusPreload & { ticket: string } {
  const nonce = randomBytes(16).toString('base64url')
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv('aes-256-gcm', ticketKey(), iv)
  const body = `v1.${panoramaId}.${round}.${nonce}.${Math.floor(Date.now() / 1000) + TICKET_TTL_S}`
  const ciphertext = Buffer.concat([cipher.update(body, 'utf8'), cipher.final()])
  const ticket = Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64url')
  return { panoramaId, round, nonce, ticket }
}

/** What a ticket grants, or null if it is forged, malformed or stale. */
export function readVersusPreloadTicket(ticket: string): VersusPreload | null {
  if (typeof ticket !== 'string' || ticket.length > 256) return null
  let raw: Buffer
  try {
    raw = Buffer.from(ticket, 'base64url')
  } catch {
    return null
  }
  if (raw.length <= IV_BYTES + TAG_BYTES) return null
  try {
    const decipher = createDecipheriv('aes-256-gcm', ticketKey(), raw.subarray(0, IV_BYTES))
    decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES))
    const body = Buffer.concat([decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString('utf8')
    const [version, id, round, nonce, exp] = body.split('.')
    if (version !== 'v1' || !nonce) return null
    if (!(Number(exp) * 1000 > Date.now())) return null
    const panoramaId = Number(id)
    const roundNumber = Number(round)
    if (!Number.isInteger(panoramaId) || panoramaId <= 0 || !Number.isInteger(roundNumber) || roundNumber <= 0) return null
    return { panoramaId, round: roundNumber, nonce }
  } catch {
    return null
  }
}
