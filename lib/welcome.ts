/**
 * The welcome cards on the first visit after a big update: Discord, the year in numbers, what is new. Seen once per account
 * (User.welcomeSeen holds the key of the newest ones), not per browser. The next update takes a new WELCOME_KEY, UPDATE_AT and
 * REVIEW_YEAR, nothing else.
 */
import type { Welcome } from '@/lib/apiTypes'
import { yearReview } from '@/lib/periodStats'
import { prisma } from '@/lib/prisma'

export const WELCOME_KEY = 'redesign-2027'
/** The year the second card sums up. */
const REVIEW_YEAR = 2026
/** Accounts made from this moment on never saw the old game, so there is nothing new to show them. */
const UPDATE_AT = new Date('2026-12-31T00:00:00.000Z')

/** Is there something new for this account: it is older than the update and has not seen the cards. */
export function hasWelcome(user: { welcomeSeen: string | null; createdAt: Date }): boolean {
  return user.welcomeSeen !== WELCOME_KEY && user.createdAt < UPDATE_AT
}

/** The cards this account has not seen yet, or null. */
export async function welcomeFor(userId: number): Promise<Welcome | null> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { welcomeSeen: true, createdAt: true } })
  if (!user || !hasWelcome(user)) return null
  return { key: WELCOME_KEY, year: await yearReview(userId, REVIEW_YEAR) }
}

/** Remember that this account has seen them. Safe to repeat. */
export async function markWelcomeSeen(userId: number): Promise<void> {
  await prisma.user.updateMany({ where: { id: userId }, data: { welcomeSeen: WELCOME_KEY } })
}
