import { createCipheriv, createHash, createHmac, randomBytes } from 'node:crypto'

/*
 * The sealed preload of a solo round's next panorama
 * (app/api/game/panorama/preload/route.ts).
 *
 * The client downloads the next round's image while the player reads the
 * current result, but encrypted under a key it is only given once it has
 * asked /api/game/round for that round, which is the moment the server
 * starts the round's clock. Until then the bytes are noise: the download
 * buys time, not a look.
 *
 * Wire format: iv (12) || AES-256-GCM ciphertext || tag (16). The plaintext
 * is [image][random padding][image length, 8 bytes little-endian], padded to
 * a multiple of PAD_BLOCK, so the download's size names a bucket rather than
 * a panorama (the token route keeps Content-Length off for the same reason).
 */

const PAD_BLOCK = 256 * 1024
const IV_BYTES = 12

let secretCache: Buffer | null = null

function secret(): Buffer {
  if (secretCache) return secretCache
  const env = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  // Without a secret (a development box) a per-process key still works: the
  // preload and the key request hit the same process.
  secretCache = env ? createHash('sha256').update(`gg-preload|${env}`).digest() : randomBytes(32)
  return secretCache
}

/** The key for one round of one session. Deterministic, so it is never stored. */
export function preloadKey(sessionId: number, roundNumber: number, panoramaId: number): Buffer {
  return createHmac('sha256', secret()).update(`gg-preload:v1:${sessionId}:${roundNumber}:${panoramaId}`).digest()
}

export function sealPanorama(image: Buffer, key: Buffer): Buffer {
  const body = image.length + 8
  const padded = Math.ceil(body / PAD_BLOCK) * PAD_BLOCK
  const plain = Buffer.alloc(padded)
  image.copy(plain, 0)
  randomBytes(padded - body).copy(plain, image.length)
  plain.writeBigUInt64LE(BigInt(image.length), padded - 8)

  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const sealed = Buffer.concat([cipher.update(plain), cipher.final()])
  return Buffer.concat([iv, sealed, cipher.getAuthTag()])
}
