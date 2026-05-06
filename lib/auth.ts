import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { prisma } from './prisma'
import { authConfig } from '@/auth.config'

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

        const valid = await bcrypt.compare(credentials.password as string, user.passwordHash)
        if (!valid) return null
        if (user.isBanned) return null
        if (!user.emailVerified) return null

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
