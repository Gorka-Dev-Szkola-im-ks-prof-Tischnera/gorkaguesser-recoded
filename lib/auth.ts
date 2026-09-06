import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { prisma } from './prisma'
import { authConfig } from '@/auth.config'
import { consumeLoginTicket } from '@/lib/gorkaapi/tickets'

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
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) return null

        const user = await prisma.user.findUnique({
          where: { username: credentials.username as string },
        })
        if (!user) return null

        // Accounts created by the GorkaAPI login carry a bcrypt of random bytes
        // in `passwordHash`, which no submitted password can ever match. The
        // check is here anyway so the outcome does not depend on that: the flag
        // is the truth, and it is answered with the same silent null as a wrong
        // password, because a distinct message would tell anyone with a
        // username list which accounts came from the school.
        if (!user.hasPassword) return null

        const valid = await bcrypt.compare(credentials.password as string, user.passwordHash)
        if (!valid) return null
        if (user.isBanned) return null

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
      name?: string | null
      email?: string | null
      image?: string | null
    }
  }
}
