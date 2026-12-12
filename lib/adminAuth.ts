import bcrypt from 'bcryptjs'
import { NextResponse } from 'next/server'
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

/* ── Step-up for accounts without a password ──────────────────────────────
   An account made by the GorkaAPI login never chose a password
   (User.hasPassword false), so "re-enter your password" locked such an admin
   out of every irreversible action. Their step-up is a recent GorkaAPI login
   instead: the session must have signed in within STEP_UP_FRESH_S (the time
   is stamped into the JWT at sign-in, auth.config.ts), and the admin types the
   action's phrase. A stolen session cookie does not refresh that time; only a
   new GorkaAPI login does. Accounts with a password are unchanged: password
   only, the phrase is not an alternative. */

/** How recent a GorkaAPI login must be to stand in for the password. */
export const STEP_UP_FRESH_S = 10 * 60

export type StepUpMethod = 'password' | 'gorkaapi'

export interface StepUpStatus {
  method: StepUpMethod
  /** gorkaapi only: until when (epoch ms) the current login counts as fresh; null when it already does not. */
  freshUntil: number | null
}

function freshUntil(session: Session): number | null {
  const at = session.user.authTime
  if (typeof at !== 'number') return null
  const until = (at + STEP_UP_FRESH_S) * 1000
  return until > Date.now() ? until : null
}

/** Which step-up this admin gets, for the confirm field in the admin panel. */
export async function stepUpStatus(session: Session): Promise<StepUpStatus> {
  const user = await prisma.user.findUnique({ where: { id: parseInt(session.user.id) }, select: { hasPassword: true } })
  if (user?.hasPassword !== false) return { method: 'password', freshUntil: null }
  return { method: 'gorkaapi', freshUntil: freshUntil(session) }
}

/** Case, spacing and Polish letters do not matter; the words do. */
function samePhrase(typed: unknown, phrase: string): boolean {
  if (typeof typed !== 'string') return false
  const norm = (v: string) => v.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleUpperCase('pl-PL')
  return norm(typed) === norm(phrase)
}

/**
 * The step-up on an irreversible admin action. `body` is the request body as
 * sent by features/admin/StepUpField.tsx: `password` for an account that has
 * one, `phrase` (the action's words typed out) for one that does not.
 * Returns null when it passes, or the response to send back.
 */
export async function verifyStepUp(
  session: Session,
  body: { password?: unknown; phrase?: unknown },
  phrase: string,
): Promise<NextResponse | null> {
  if (!allowStepUpAttempt(session)) {
    return NextResponse.json({ error: 'Za dużo prób. Spróbuj później.' }, { status: 429 })
  }
  const user = await prisma.user.findUnique({
    where: { id: parseInt(session.user.id) },
    select: { passwordHash: true, hasPassword: true },
  })
  if (!user) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  if (user.hasPassword) {
    if (typeof body.password !== 'string' || body.password.length === 0) {
      return NextResponse.json({ error: 'Podaj swoje hasło, żeby potwierdzić.', code: 'password_required' }, { status: 400 })
    }
    if (!(await bcrypt.compare(body.password, user.passwordHash))) {
      return NextResponse.json({ error: 'Nieprawidłowe hasło', code: 'password_wrong' }, { status: 403 })
    }
    return null
  }

  if (freshUntil(session) === null) {
    return NextResponse.json(
      { error: 'Zaloguj się ponownie przez GorkaAPI i wróć tu w ciągu 10 minut.', code: 'reauth_required' },
      { status: 403 },
    )
  }
  if (!samePhrase(body.phrase, phrase)) {
    return NextResponse.json({ error: `Przepisz dokładnie: ${phrase}`, code: 'phrase_wrong' }, { status: 403 })
  }
  return null
}
