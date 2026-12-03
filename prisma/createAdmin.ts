import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import bcrypt from 'bcryptjs'

/**
 * One-off: create an admin account, or grant admin to an existing one.
 *
 *   ADMIN_USERNAME=someone ADMIN_PASSWORD='a long random password' \
 *     ADMIN_EMAIL=someone@example.com npx tsx prisma/createAdmin.ts
 *
 * Nothing has a default. An earlier version of this script shipped a fixed
 * username and password, which are in git history and must be treated as
 * public. An existing account only gets `isAdmin: true`; its password is left
 * alone. The password is never printed.
 */

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

async function main() {
  const username = process.env.ADMIN_USERNAME?.trim()
  const password = process.env.ADMIN_PASSWORD
  const email = process.env.ADMIN_EMAIL?.trim()

  if (!username) throw new Error('Set ADMIN_USERNAME.')

  const existing = await prisma.user.findUnique({ where: { username }, select: { id: true } })
  if (existing) {
    await prisma.user.update({ where: { id: existing.id }, data: { isAdmin: true } })
    console.log(`Granted admin to existing user ${username} (id: ${existing.id}). Password unchanged.`)
    return
  }

  if (!password || password.length < 12) throw new Error('Set ADMIN_PASSWORD (at least 12 characters) to create a new account.')
  if (!email) throw new Error('Set ADMIN_EMAIL to create a new account.')

  const user = await prisma.user.create({
    data: { username, email, passwordHash: await bcrypt.hash(password, 12), isAdmin: true },
  })
  console.log(`Created admin user ${user.username} (id: ${user.id}).`)
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
