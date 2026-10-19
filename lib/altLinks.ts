import { prisma } from '@/lib/prisma'

/**
 * Alt accounts: who might be the same person, and who a moderator has said IS.
 *
 * Suspicion is computed on demand from AccountSignal and shown to moderators;
 * it never blocks, limits or flags a player on its own. A lot of people play
 * from school, on the same wifi and sometimes the same lab PC, so a shared
 * address or even a shared browser is a reason to look, not a verdict.
 *
 * Only a moderator's "confirmed" AltLink makes two accounts linked, and only
 * linked accounts are swept up by a bot ban (see `linkedGroup`).
 */

/**
 * A fingerprint shared by this many accounts or more is a shared network or a
 * shared machine (the school, a lab PC), and is ignored as evidence. Kept low
 * for devices because one browser profile used by four accounts is already a
 * computer room, not a person with alts.
 */
export const CROWD_LIMIT = { ip: 6, device: 4 } as const

/** Weights for the suspicion score. A pair is listed at `SUSPECT_MIN` or above. */
const WEIGHT = { device: 50, ip: 20, referral: 15 } as const
export const SUSPECT_MIN = 40

export interface AltSuspect {
  a: { id: number; username: string; isBanned: boolean; createdAt: string }
  b: { id: number; username: string; isBanned: boolean; createdAt: string }
  score: number
  sharedDevices: number
  sharedIps: number
  referral: boolean
}

/** Order a pair the way AltLink stores it. */
export function orderedPair(x: number, y: number): [number, number] {
  return x < y ? [x, y] : [y, x]
}

/** Pairs worth a moderator's look, highest score first, excluding pairs already reviewed. */
export async function altSuspects(limit = 60): Promise<AltSuspect[]> {
  // Crowded fingerprints are dropped before the self-join, not after: the
  // school address alone can carry hundreds of accounts, and pairing all of
  // them up would be tens of thousands of rows that score nothing anyway.
  const rows = await prisma.$queryRaw<{ a: number; b: number; kind: string }[]>`
    WITH shared AS (
      SELECT kind, hash
      FROM "AccountSignal"
      GROUP BY kind, hash
      HAVING COUNT(DISTINCT "userId") > 1
         AND COUNT(DISTINCT "userId") < CASE WHEN kind = 'device' THEN ${CROWD_LIMIT.device}::int ELSE ${CROWD_LIMIT.ip}::int END
    )
    SELECT s1."userId" AS a, s2."userId" AS b, s1.kind AS kind
    FROM shared c
    JOIN "AccountSignal" s1 ON s1.kind = c.kind AND s1.hash = c.hash
    JOIN "AccountSignal" s2 ON s2.kind = c.kind AND s2.hash = c.hash AND s1."userId" < s2."userId"
  `
  if (rows.length === 0) return []

  const pairs = new Map<string, { a: number; b: number; device: number; ip: number }>()
  for (const r of rows) {
    const key = `${r.a}:${r.b}`
    const p = pairs.get(key) ?? { a: r.a, b: r.b, device: 0, ip: 0 }
    if (r.kind === 'device') p.device++
    else p.ip++
    pairs.set(key, p)
  }

  const ids = [...new Set([...pairs.values()].flatMap((p) => [p.a, p.b]))]
  const [users, reviewed] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, username: true, isBanned: true, createdAt: true, referredById: true },
    }),
    prisma.altLink.findMany({
      where: { OR: [{ userAId: { in: ids } }, { userBId: { in: ids } }] },
      select: { userAId: true, userBId: true },
    }),
  ])
  const byId = new Map(users.map((u) => [u.id, u]))
  const reviewedKeys = new Set(reviewed.map((l) => `${l.userAId}:${l.userBId}`))

  const out: AltSuspect[] = []
  for (const [key, p] of pairs) {
    if (reviewedKeys.has(key)) continue
    const ua = byId.get(p.a)
    const ub = byId.get(p.b)
    if (!ua || !ub) continue
    const referral = ua.referredById === ub.id || ub.referredById === ua.id
    const score = p.device * WEIGHT.device + p.ip * WEIGHT.ip + (referral ? WEIGHT.referral : 0)
    if (score < SUSPECT_MIN) continue
    out.push({
      a: { id: ua.id, username: ua.username, isBanned: ua.isBanned, createdAt: ua.createdAt.toISOString() },
      b: { id: ub.id, username: ub.username, isBanned: ub.isBanned, createdAt: ub.createdAt.toISOString() },
      score,
      sharedDevices: p.device,
      sharedIps: p.ip,
      referral,
    })
  }
  return out.sort((x, y) => y.score - x.score).slice(0, limit)
}

/**
 * Every account linked to `userId` through confirmed AltLinks, transitively,
 * the account itself included. This is the set a bot ban covers.
 */
export async function linkedGroup(userId: number): Promise<number[]> {
  const seen = new Set<number>([userId])
  let frontier = [userId]
  // Bounded: a link graph is a handful of accounts per person, and a runaway
  // chain is a moderation mistake that should not ban half the school.
  for (let depth = 0; depth < 6 && frontier.length > 0; depth++) {
    const links = await prisma.altLink.findMany({
      where: {
        status: 'confirmed',
        OR: [{ userAId: { in: frontier } }, { userBId: { in: frontier } }],
      },
      select: { userAId: true, userBId: true },
    })
    const next: number[] = []
    for (const l of links) {
      for (const id of [l.userAId, l.userBId]) {
        if (!seen.has(id)) {
          seen.add(id)
          next.push(id)
        }
      }
    }
    frontier = next
  }
  return [...seen]
}
