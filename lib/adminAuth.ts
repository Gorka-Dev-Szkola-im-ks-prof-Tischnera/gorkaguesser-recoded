import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import type { Session } from 'next-auth'
import { createRateLimitStore, checkRateLimit } from '@/lib/rateLimit'

export async function requireAdmin(): Promise<Session | null> {
  const session = await auth()
  if (!session?.user?.id) return null
  const user = await prisma.user.findUnique({ where: { id: parseInt(session.user.id) }, select: { isAdmin: true } })
  return user?.isAdmin ? session : null
}

export async function requireAdminOrMod(): Promise<Session | null> {
  const session = await auth()
  if (!session?.user?.id) return null
  const user = await prisma.user.findUnique({ where: { id: parseInt(session.user.id) }, select: { isAdmin: true, isModerator: true } })
  return (user?.isAdmin || user?.isModerator) ? session : null
}

/**
 * Whether the signed-in staff member may take a moderation action against
 * `targetId`. Nobody acts on an admin through these routes, and only an admin
 * acts on a moderator. Without this a single compromised moderator account
 * could ban every admin and lock the owners out of the site.
 */
export async function canModerateTarget(session: Session, targetId: number): Promise<boolean> {
  const [caller, target] = await Promise.all([
    prisma.user.findUnique({ where: { id: parseInt(session.user.id) }, select: { isAdmin: true } }),
    prisma.user.findUnique({ where: { id: targetId }, select: { isAdmin: true, isModerator: true } }),
  ])
  if (!target) return true // let the route answer its own "not found"
  if (target.isAdmin) return false
  if (target.isModerator && !caller?.isAdmin) return false
  return true
}

const stepUpAttempts = createRateLimitStore()

/**
 * Throttle for the "re-enter your password" step-up on irreversible admin
 * actions. That check only matters once an admin session is already hijacked,
 * and then nothing else stops it being brute-forced: 5 tries per 15 minutes.
 */
export function allowStepUpAttempt(session: Session): boolean {
  return checkRateLimit(stepUpAttempts, `u:${session.user.id}`, 5, 15 * 60 * 1000)
}
