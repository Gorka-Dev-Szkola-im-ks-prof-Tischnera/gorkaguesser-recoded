import { prisma } from '@/lib/prisma'
import { isReferralCode } from '@/features/auth/referralCode'
import { requestFriendOnReferral } from '@/lib/friends'

/**
 * Carrying a referral code ("Poleć znajomego") through a GorkaAPI sign-up.
 *
 * The classic form posted the code along with the new account, so
 * /api/auth/register could set `User.referredById` in the same insert. A
 * GorkaAPI sign-up has no form of ours in the middle: the account is created by
 * the callback, after a round trip through the provider that can take half an
 * hour (school mail, a six digit code, a username). So the start route parks the
 * code in this cookie on the way out, and the callback reads it on the way back
 * in and applies it only if that very login created the account.
 *
 * httpOnly and scoped to /api/auth/gorkaapi like the flow cookie, so no page
 * script and no other route ever sees it. `lax`, not `strict`: the callback is a
 * cross-site top-level GET from the provider, and `strict` would withhold the
 * cookie on exactly that request. Not signed: the code is the referrer's public
 * username, which the player chose by opening the invite link, so there is
 * nothing for them to forge that they could not type into the URL anyway.
 */

export const REFERRAL_COOKIE_NAME = 'gg_gorkaapi_ref'

/** An hour: the flow cookie's half hour, plus room for a slow mailbox. Listed on /cookies. */
export const REFERRAL_MAX_AGE_S = 60 * 60

export function referralCookieOptions(): {
  httpOnly: boolean
  sameSite: 'lax'
  secure: boolean
  path: string
  maxAge: number
} {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/auth/gorkaapi',
    maxAge: REFERRAL_MAX_AGE_S,
  }
}

/** The cookie value, or null when it is missing or not a code. */
export function readReferralCookie(raw: string | undefined): string | null {
  return raw && isReferralCode(raw) ? raw : null
}

/**
 * Set `referredById` on an account the GorkaAPI flow has just created, the way
 * /api/auth/register does at insert time: the code is the referrer's
 * `referralCode` (their username), and an unknown code is ignored rather than
 * refused. On top of that, a banned referrer earns nothing and an account can
 * never refer itself.
 *
 * `updateMany` with `referredById: null` so this can only ever fill an empty
 * column, never move a referral from one person to another. Never throws: a
 * referral is a bonus, and a database hiccup here must not turn a successful
 * sign-in into an error screen.
 */
export async function applyReferral(userId: number, code: string): Promise<void> {
  try {
    const referrer = await prisma.user.findUnique({
      where: { referralCode: code },
      select: { id: true, isBanned: true },
    })
    if (!referrer || referrer.isBanned || referrer.id === userId) return

    const res = await prisma.user.updateMany({
      where: { id: userId, referredById: null },
      data: { referredById: referrer.id },
    })
    // The referrer gets a friend request from them (idempotent, never throws).
    if (res.count === 1) await requestFriendOnReferral(referrer.id, userId)
  } catch (error) {
    console.error('gorkaapi: could not apply the referral code to a new account', error)
  }
}
