import { createHmac } from 'crypto'
import { prisma } from '@/lib/prisma'
import { clientIp as trustedClientIp } from '@/lib/rateLimit'

/**
 * Hashed fingerprints for spotting alt accounts.
 *
 * Two kinds, both stored only as an HMAC so the table holds nothing anyone can
 * read an address or a device out of:
 *
 *  - `ip`: the client address from x-forwarded-for. Weak on its own. A whole
 *    school sits behind one address, so lib/altLinks.ts treats any address
 *    shared by many accounts as "a shared network" and gives it no weight.
 *  - `device`: the random `gg_did` cookie proxy.ts hands every browser. Two
 *    accounts on one browser profile is a much stronger hint, but still not
 *    proof (a family computer, a school lab PC), which is why nothing here
 *    blocks anyone: it feeds a moderator's review queue and nothing else.
 */

export const DEVICE_COOKIE = 'gg_did'

/** Signals unseen this long are deleted. Matches the privacy policy. */
const RETENTION_MS = 90 * 86_400_000

let cachedKey: string | null = null

function hmacKey(): string | null {
  if (cachedKey) return cachedKey
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  if (!secret) return null
  // Domain-separated from every other use of AUTH_SECRET in the app.
  cachedKey = createHmac('sha256', secret).update('gg-account-signals-v1').digest('hex')
  return cachedKey
}

/** HMAC of one raw value, or null when no secret is configured (a dev box). */
export function signalHash(kind: 'ip' | 'device', raw: string): string | null {
  const key = hmacKey()
  if (!key || !raw) return null
  return createHmac('sha256', key).update(`${kind}:${raw}`).digest('hex').slice(0, 40)
}

/**
 * The client's address as the platform proxy reports it. Delegates to the
 * shared helper, which never trusts the client-written first XFF entry.
 */
export function clientIp(headers: Headers): string | null {
  const ip = trustedClientIp(headers)
  return ip === 'unknown' ? null : ip
}

/** The gg_did value, read from the raw Cookie header so this works from any route. */
export function deviceId(headers: Headers): string | null {
  const cookie = headers.get('cookie')
  if (!cookie) return null
  for (const part of cookie.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    // A real id is a UUID; anything else is somebody typing into devtools.
    if (name === DEVICE_COOKIE) {
      const value = rest.join('=')
      return /^[0-9a-f-]{36}$/i.test(value) ? value : null
    }
  }
  return null
}

/**
 * Note where this player is playing from. Best-effort and never throws: a
 * game must start whether or not the bookkeeping managed to write.
 */
export async function recordAccountSignals(userId: number, headers: Headers, now: Date = new Date()): Promise<void> {
  try {
    const pairs: { kind: 'ip' | 'device'; raw: string | null }[] = [
      { kind: 'ip', raw: clientIp(headers) },
      { kind: 'device', raw: deviceId(headers) },
    ]
    for (const { kind, raw } of pairs) {
      const hash = raw ? signalHash(kind, raw) : null
      if (!hash) continue
      await prisma.accountSignal.upsert({
        where: { userId_kind_hash: { userId, kind, hash } },
        create: { userId, kind, hash, firstSeenAt: now, lastSeenAt: now },
        update: { lastSeenAt: now, hits: { increment: 1 } },
      })
    }
    // Retention runs on a small share of writes instead of a cron the app
    // does not have; the delete is index-backed on lastSeenAt.
    if (Math.random() < 0.02) {
      await prisma.accountSignal.deleteMany({ where: { lastSeenAt: { lt: new Date(now.getTime() - RETENTION_MS) } } })
    }
  } catch {
    /* bookkeeping only */
  }
}
