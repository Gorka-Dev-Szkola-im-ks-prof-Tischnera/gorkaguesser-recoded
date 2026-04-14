import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import bcrypt from 'bcryptjs'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

async function main() {
  const passwordHash = await bcrypt.hash('ChangeMe123!', 12)

  const user = await prisma.user.upsert({
    where: { username: 'reimaginedpixel' },
    update: { isAdmin: true },
    create: {
      username: 'reimaginedpixel',
      email: 'admin@reimaginedpixel.com',
      passwordHash,
      isAdmin: true,
    },
  })

  console.log(`✓ User created/updated: ${user.username} (id: ${user.id}) — isAdmin: ${user.isAdmin}`)
  console.log('  Default password: ChangeMe123! — change it immediately after logging in.')
}

main().catch(console.error).finally(() => prisma.$disconnect())
