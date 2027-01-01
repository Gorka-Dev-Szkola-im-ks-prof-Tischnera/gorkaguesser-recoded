import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { prisma } from './prisma'
import { authConfig } from '@/auth.config'
import { consumeLoginTicket } from '@/lib/gorkaapi/tickets'
import { findUserForLogin } from '@/lib/loginLookup'
import { createRateLimitStore, checkRateLimit, refundRateLimit, clientIp } from '@/lib/rateLimit'

/*
 * Password login throttling. Usernames are public (leaderboard, profiles), so
 * without this an online dictionary attack against an admin account was only
 * slowed by bcrypt. Only FAILED attempts count in the end, so a whole school
 * behind one NAT address logging in at the start of a lesson is not affected.
 * Every attempt is counted up front and refunded on success: checking first
 * and counting after the bcrypt await let a parallel burst all pass the check.
 *
 *  - per account: stops guessing one account from many addresses. Keyed on the
 *    account that was found, not on what was typed: a nick, its letter cases, the
 *    e-mail and its Gmail spellings are one account with one bucket;
 *  - per IP: stops spraying many accounts from one address.
 *
 * A locked-out attempt gets the same silent null as a wrong password, so the
 * response says nothing about whether the account exists.
 */
const loginFailuresByUser = createRateLimitStore()
const loginFailuresByIp = createRateLimitStore()
const LOGIN_WINDOW_MS = 15 * 60 * 1000
const USER_FAILURE_LIMIT = 10
const IP_FAILURE_LIMIT = 50

/** Compared when there is no account to compare with, so the time of an answer does not say whether an address has one. */
let nobody: Promise<string> | undefined
const nobodysHash = () => (nobody ??= bcrypt.hash(crypto.randomUUID(), 12))

/** The shape both providers hand back, so a session looks the same either way. */
function toAuthUser(user: {
  id: number
  username: string
  displayName: string
  email: string
  isAdmin: boolean
  isModerator: boolean
  isBanned: boolean
  emailVerified: boolean
}) {
  return {
    id: String(user.id),
    name: user.username,
    displayName: user.displayName || user.username,
    email: user.email,
    isAdmin: user.isAdmin,
    isModerator: user.isModerator,
    isBanned: user.isBanned,
    isEmailVerified: user.emailVerified,
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        username: { label: 'Nazwa użytkownika' },
        password: { label: 'Hasło', type: 'password' },
      },
      async authorize(credentials, request) {
        if (!credentials?.username || !credentials?.password) return null

        const typed = String(credentials.username).slice(0, 320)
        const user = await findUserForLogin(typed)
        const userKey = user ? `u:${user.id}` : typed.trim().toLowerCase()
        const ipKey = request?.headers ? clientIp(request.headers) : 'unknown'
        const userOk = checkRateLimit(loginFailuresByUser, userKey, USER_FAILURE_LIMIT, LOGIN_WINDOW_MS)
        const ipOk = checkRateLimit(loginFailuresByIp, ipKey, IP_FAILURE_LIMIT, LOGIN_WINDOW_MS)
        if (!userOk || !ipOk) {
          // Give back whichever one did count, so a lockout on one key does
          // not keep inflating the other.
          if (userOk) refundRateLimit(loginFailuresByUser, userKey)
          if (ipOk) refundRateLimit(loginFailuresByIp, ipKey)
          return null
        }

        // Accounts created by the GorkaAPI login carry a bcrypt of random bytes
        // in `passwordHash`, which no submitted password can ever match. The
        // check is here anyway so the outcome does not depend on that: the flag
        // is the truth, and it is answered with the same silent null as a wrong
        // password, because a distinct message would tell anyone with a
        // username list which accounts came from the school.
        const valid = await bcrypt.compare(String(credentials.password), user?.hasPassword ? user.passwordHash : await nobodysHash())
        if (!user?.hasPassword || !valid) return null
        if (user.isBanned) return null

        // Right password: this attempt does not count against either limit.
        refundRateLimit(loginFailuresByUser, userKey)
        refundRateLimit(loginFailuresByIp, ipKey)
        return toAuthUser(user)
      },
    }),

    /**
     * The GorkaAPI half of the login. It authenticates nobody by itself: the
     * OIDC callback route has already done that, and hands over a single-use
     * ticket that this provider trades for the account it was minted for.
     * Tickets live two minutes and are stored only as a hash, so this is not a
     * second, weaker password field.
     */
    Credentials({
      id: 'gorkaapi',
      credentials: { ticket: { type: 'text' } },
      async authorize(credentials) {
        const ticket = credentials?.ticket
        if (typeof ticket !== 'string' || !ticket) return null

        const userId = await consumeLoginTicket(ticket)
        if (userId === null) return null

        const user = await prisma.user.findUnique({ where: { id: userId } })
        if (!user) return null
        // Checked here as well as in `resolveLoginUser`: a ban that lands
        // between minting the ticket and spending it must still take effect.
        if (user.isBanned) return null

        return toAuthUser(user)
      },
    }),
  ],
})

declare module 'next-auth' {
  interface User {
    isAdmin?: boolean
    isModerator?: boolean
    isBanned?: boolean
    isEmailVerified?: boolean
    displayName?: string
  }
  interface Session {
    user: {
      id: string
      isAdmin: boolean
      isModerator: boolean
      isBanned: boolean
      isEmailVerified: boolean
      displayName: string
      /** When this session signed in (epoch seconds); null on tokens minted before it was recorded. */
      authTime?: number | null
      name?: string | null
      email?: string | null
      image?: string | null
    }
  }
}
