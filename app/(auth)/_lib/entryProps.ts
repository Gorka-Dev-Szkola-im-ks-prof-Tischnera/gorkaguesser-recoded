import { classicRegistrationEnabled, turnstileSiteKey } from '@/app/api/auth/register/classic'
import { gorkaApiHelpUrl } from '@/features/auth/gorkaApiHelp'
import { isReferralCode } from '@/features/auth/referralCode'
import { isGorkaApiConfigured } from '@/lib/gorkaapi/config'
import { safeReturnTo } from '@/lib/gorkaapi/returnTo'
import { prisma } from '@/lib/prisma'
import type { EntryProps } from '../_components/Entry'
import type { Invite } from '../_components/FirstTime'
import { drawPlaces } from './quiz'

/** What each of the two gets once the new player has played enough. Paid by app/api/game/finish and app/api/referrals/claim: keep in step. */
const INVITE_COINS = 50
const INVITE_GEMS = 10

export type Query = Record<string, string | string[] | undefined>

export const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value : null)

/**
 * Who sent the invite. Looked up, not trusted: a code that names nobody (or a banned account) shows no invite and is not passed on, so a
 * mistyped link does not promise a reward nobody pays out. The name is on that player's public profile already.
 */
async function loadInvite(code: string | null): Promise<Invite | null> {
  if (!isReferralCode(code)) return null
  try {
    const from = await prisma.user.findUnique({ where: { referralCode: code }, select: { username: true, displayName: true, isBanned: true } })
    if (!from || from.isBanned) return null
    return { code, name: from.displayName || from.username, coins: INVITE_COINS, gems: INVITE_GEMS }
  } catch (error) {
    // The invite is a bonus. It must not take the sign-up down with it.
    console.error('register: could not look up the referral code', error)
    return null
  }
}

/**
 * Everything /login, /register and /forgot-password need from the server, in one place, because they are one screen.
 *
 * `?callbackUrl=` is only ever a path of this site (safeReturnTo). `?gorkaapi=<code>` comes back from a sign-in that took over the whole
 * tab, `?haslo=1` asks for the old account's form, and `?verified=1` follows a confirmed address, which only password accounts have.
 */
export async function loadEntry(query: Query, inviteCode?: string): Promise<EntryProps> {
  const [invite, places] = await Promise.all([loadInvite(inviteCode ?? one(query.ref)), drawPlaces(2)])
  const wanted = safeReturnTo(one(query.callbackUrl))
  const verified = one(query.verified) === '1'
  return {
    school: isGorkaApiConfigured(),
    helpUrl: gorkaApiHelpUrl(),
    classic: classicRegistrationEnabled(),
    siteKey: turnstileSiteKey(),
    invite,
    places,
    returnTo: wanted === '/' ? '/home' : wanted,
    fail: one(query.gorkaapi),
    old: verified || one(query.haslo) === '1',
    notice: verified ? 'E-mail potwierdzony! Możesz się zalogować.' : undefined,
  }
}
