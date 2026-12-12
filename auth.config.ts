import type { NextAuthConfig } from 'next-auth'

export const authConfig = {
  providers: [],
  callbacks: {
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id
        token.isAdmin = (user as { isAdmin?: boolean }).isAdmin ?? false
        token.isModerator = (user as { isModerator?: boolean }).isModerator ?? false
        token.isBanned = (user as { isBanned?: boolean }).isBanned ?? false
        token.isEmailVerified = (user as { isEmailVerified?: boolean }).isEmailVerified ?? false
        token.displayName = (user as { displayName?: string }).displayName ?? (token.name as string ?? '')
        // When this sign-in happened (epoch seconds). Set only here, never by an
        // update, so the step-up on irreversible admin actions can ask for a
        // recent login from accounts that have no password (lib/adminAuth.ts).
        token.authTime = Math.floor(Date.now() / 1000)
      }
      if (trigger === 'update' && (session as { displayName?: string })?.displayName) {
        token.displayName = (session as { displayName: string }).displayName
      }
      return token
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.isAdmin = token.isAdmin as boolean
        session.user.isModerator = token.isModerator as boolean
        session.user.isBanned = token.isBanned as boolean
        session.user.isEmailVerified = token.isEmailVerified as boolean
        session.user.displayName = (token.displayName as string) || (token.name as string) || ''
        session.user.authTime = typeof token.authTime === 'number' ? token.authTime : null
      }
      return session
    },
  },
  pages: {
    signIn: '/login',
  },
  session: { strategy: 'jwt' },
  trustHost: true,
} satisfies NextAuthConfig
