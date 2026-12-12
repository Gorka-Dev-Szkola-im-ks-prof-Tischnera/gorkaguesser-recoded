import { prisma } from '@/lib/prisma'
import { isGorkaApiConfigured } from '@/lib/gorkaapi/config'
import { gorkaApiHelpUrl } from '@/features/auth/gorkaApiHelp'
import { isReferralCode } from '@/features/auth/referralCode'
import { classicRegistrationEnabled } from '@/app/api/auth/register/classic'
import type { RegisterIntroProps } from './RegisterIntro'

/**
 * Everything /register and /register/referral/<code> need from the server, in
 * one place so the two cannot drift: which ways to sign up this deploy offers,
 * and who invited the player, if anyone.
 *
 * The invite is looked up rather than trusted. A code that names nobody (or a
 * banned account) shows no invite and is not passed on, so a mistyped link
 * does not promise a reward nobody will pay out. Showing the inviter's display
 * name is fine: it is on their public profile already.
 */
export async function loadRegisterProps(rawRef: string | null | undefined): Promise<RegisterIntroProps> {
  let referral: RegisterIntroProps['referral'] = null

  if (isReferralCode(rawRef)) {
    try {
      const referrer = await prisma.user.findUnique({
        where: { referralCode: rawRef },
        select: { username: true, displayName: true, isBanned: true },
      })
      if (referrer && !referrer.isBanned) {
        referral = { code: rawRef, name: referrer.displayName || referrer.username }
      }
    } catch (error) {
      // The invite is a bonus. A database hiccup must not take the sign-up
      // page down with it.
      console.error('register: could not look up the referral code', error)
    }
  }

  return {
    gorkaApiEnabled: isGorkaApiConfigured(),
    helpUrl: gorkaApiHelpUrl(),
    classicEnabled: classicRegistrationEnabled(),
    referral,
  }
}
