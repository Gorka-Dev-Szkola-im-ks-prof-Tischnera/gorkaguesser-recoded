import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import type { Session } from 'next-auth'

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
