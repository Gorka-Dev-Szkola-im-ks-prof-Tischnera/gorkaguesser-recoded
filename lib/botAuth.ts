import { createHash, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'

/**
 * Shared-secret guard for the `/api/bot/*` surface used by the Gorek Discord bot.
 *
 * These routes are listed in `proxy.ts` as public, because the proxy's session
 * check would 307 a machine caller to the HTML login page instead of returning
 * JSON. "Public to the proxy" is not "public": every handler under /api/bot
 * calls this first, and this is the only thing standing in front of them.
 *
 * Fails closed. With no BOT_API_TOKEN configured the whole surface answers 503,
 * so a deploy that forgets the variable is loudly broken rather than quietly
 * open.
 */

/** Hash before comparing so the compare is constant-length and cannot leak the token's length. */
function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest()
}

/**
 * Returns a `Response` to send back when the caller is not the bot, or `null`
 * when the request is authorised and the handler should continue.
 */
export function requireBot(request: Request): NextResponse | null {
  const secret = process.env.BOT_API_TOKEN

  if (!secret) {
    return NextResponse.json({ error: 'BOT_DISABLED' }, { status: 503 })
  }

  const header = request.headers.get('authorization') ?? ''
  const presented = header.startsWith('Bearer ') ? header.slice(7).trim() : ''

  if (!presented || !timingSafeEqual(digest(presented), digest(secret))) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
  }

  return null
}

/** SHA-256 hex, for storing link tokens without storing the token. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
