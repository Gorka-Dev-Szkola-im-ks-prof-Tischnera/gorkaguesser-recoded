import { createHash, randomInt } from 'crypto'

/**
 * Generate a 6-digit one-time code plus its sha256 hash and expiry.
 * Single source of truth for the code/hash/expires triple used by
 * registration, email verification (initial + resend) and email-change.
 */
export function generateVerificationCode(ttlMs: number): { code: string; codeHash: string; expires: Date } {
  const code = String(randomInt(100000, 1000000))
  const codeHash = createHash('sha256').update(code).digest('hex')
  const expires = new Date(Date.now() + ttlMs)
  return { code, codeHash, expires }
}
