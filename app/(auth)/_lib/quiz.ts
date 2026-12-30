import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt } from 'node:crypto'
import { AVAILABLE_BUILDINGS, FLOORS } from '@/lib/constants'
import { prisma } from '@/lib/prisma'
import type { QuizPlace } from '../_components/useQuiz'

/**
 * "Gdzie to jest?" on the wall of the sign-in screen: a real place out of the game and three floors to choose from.
 *
 * The browser never learns which place it looks at. It holds a ticket: the place, its floor and an expiry, encrypted with AES-256-GCM, so
 * the answer cannot be read out of the page before the guess. lib/panoramaToken.ts does the same for a round of the game, and the key is
 * another one here on purpose. With the same key the picture of a running round could be handed to this quiz, which would tell its floor.
 */

const TTL_SECONDS = 6 * 60 * 60
/** AES-GCM standard: 96-bit IV, 128-bit tag. */
const IV_BYTES = 12
const TAG_BYTES = 16
/** How many floors one can choose from. */
const OPTIONS = 3

let cachedKey: Buffer | null = null

function key(): Buffer {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  // Without a secret NextAuth does not start in production, so a key of this process is only ever used in development.
  cachedKey ??= secret ? createHash('sha256').update(`login-quiz:${secret}`).digest() : randomBytes(32)
  return cachedKey
}

function signTicket(id: number, floor: number): string {
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  const body = `${id}.${floor}.${Math.floor(Date.now() / 1000) + TTL_SECONDS}`
  const sealed = Buffer.concat([cipher.update(body, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), sealed]).toString('base64url')
}

/** The place in a ticket, or null when it is made up, damaged or too old. */
export function readTicket(ticket: string): { id: number; floor: number } | null {
  const raw = Buffer.from(ticket, 'base64url')
  if (raw.length <= IV_BYTES + TAG_BYTES) return null
  try {
    const decipher = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, IV_BYTES))
    decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES))
    const body = Buffer.concat([decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString('utf8')
    const [id, floor, until] = body.split('.').map(Number)
    return until * 1000 > Date.now() ? { id, floor } : null
  } catch {
    return null
  }
}

/** Three floors in a row with the right one among them. Where the row starts is drawn, or the middle one would be the answer too often. */
function floorsAround(floor: number): number[] {
  const first = Math.max(1, floor - OPTIONS + 1)
  const last = Math.min(FLOORS.length - OPTIONS + 1, floor)
  const start = randomInt(first, last + 1)
  return Array.from({ length: OPTIONS }, (_, k) => start + k)
}

/**
 * Random places for the quiz. Empty when there are none or the database does not answer: the sign-in screen works without them.
 */
export async function drawPlaces(count: number): Promise<QuizPlace[]> {
  try {
    const rows = await prisma.$queryRaw<{ id: number; floor: number }[]>`
      SELECT id, floor FROM "Panorama"
      WHERE "isActive" = true AND building = ${AVAILABLE_BUILDINGS[0]} AND floor BETWEEN 1 AND ${FLOORS.length} AND NOT (x = 0 AND y = 0)
      ORDER BY RANDOM() LIMIT ${count}
    `
    return rows.map(({ id, floor }) => ({ ticket: signTicket(id, floor), floors: floorsAround(floor) }))
  } catch (error) {
    console.error('login quiz: could not draw a place', error)
    return []
  }
}
