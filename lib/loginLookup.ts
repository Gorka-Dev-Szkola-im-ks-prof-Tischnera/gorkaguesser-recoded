import { prisma } from '@/lib/prisma'
import { findUserByEmail } from '@/lib/emailLookup'

/**
 * The account somebody means on the sign-in form: a nick in any letter case, with or without the @ in front, or the e-mail address.
 * A phone likes to start a word with a capital letter, and after a month the address is what people still remember.
 */
export async function findUserForLogin(typed: string) {
  const name = typed.trim().replace(/^@/, '')
  if (!name) return null
  if (name.includes('@')) return findUserByEmail(name)

  const exact = await prisma.user.findUnique({ where: { username: name } })
  if (exact) return exact
  // Old accounts may differ by letter case only. Then it takes the exact spelling.
  const alike = await prisma.$queryRaw<{ id: number }[]>`SELECT "id" FROM "User" WHERE lower("username") = ${name.toLowerCase()} LIMIT 2`
  return alike.length === 1 ? prisma.user.findUnique({ where: { id: alike[0].id } }) : null
}
