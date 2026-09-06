import { createHash, randomBytes } from 'node:crypto'

/**
 * PKCE and the CSRF state for the authorization request.
 *
 * PKCE is not optional here even though this is a confidential client with a
 * secret: the authorization code travels back through the player's browser, and
 * without a verifier anyone who can read it in flight (an extension, a shared
 * machine, a leaked Referer) can spend it. With S256 the code is useless
 * without the verifier, and the verifier never leaves the signed flow cookie.
 */

/** 32 bytes, which is the RFC 7636 recommendation and comfortably above its floor. */
export function createPkce(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  return { verifier, challenge }
}

/** The `state` parameter: opaque, single-use, compared against the flow cookie. */
export function createState(): string {
  return randomBytes(32).toString('base64url')
}
