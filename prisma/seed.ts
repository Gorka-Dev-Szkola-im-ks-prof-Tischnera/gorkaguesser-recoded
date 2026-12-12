import { execSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import bcrypt from 'bcryptjs'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

// Sibling seed scripts, run in dependency order:
//   shop (boosters + base items) → battle-pass tracks (they reference boosters
//   and chests by name): season 2026/2027, then "Plan lekcji" → quests.
const SEEDS = ['prisma/shopSeed.ts', 'prisma/seedSummerRewards.ts', 'prisma/seedSeasonPlanLekcji.ts', 'prisma/seedQuests.ts']

async function main() {
  console.log('🌱 Seeding database...')

  // Admin user.
  //
  // The password is never written in this file: an earlier version hardcoded
  // one, and that value is in git history forever, so it must be treated as
  // public. Set SEED_ADMIN_PASSWORD, or a random one is generated and printed
  // once. The `update` branch deliberately leaves passwordHash alone, so
  // re-running the seed never resets a password that was changed after login.
  const isProd = process.env.NODE_ENV === 'production'
  const envPassword = process.env.SEED_ADMIN_PASSWORD
  if (isProd && !envPassword) {
    console.log('Skipping the seed admin account: NODE_ENV=production and SEED_ADMIN_PASSWORD is not set.')
  } else {
    const plain = envPassword || randomBytes(18).toString('base64url')
    const existing = await prisma.user.findUnique({ where: { username: 'admin' }, select: { id: true } })
    if (existing) {
      console.log('Admin user "admin" already exists; its password was left unchanged.')
    } else {
      await prisma.user.create({
        data: {
          username: 'admin',
          email: 'admin@example.com',
          passwordHash: await bcrypt.hash(plain, 12),
          isAdmin: true,
          level: 5,
          coins: 9999,
          gems: 999,
        },
      })
      if (envPassword) {
        console.log('Created admin user "admin" with the password from SEED_ADMIN_PASSWORD.')
      } else {
        console.log(`Created admin user "admin" with a generated password (shown once): ${plain}`)
      }
    }
  }

  // The battle-pass tracks are owned by seedSummerRewards.ts and
  // seedSeasonPlanLekcji.ts, so level rewards are not defined inline here.
  for (const seed of SEEDS) {
    console.log(`\n▶ Running ${seed}…`)
    execSync(`npx tsx ${seed}`, { stdio: 'inherit', env: process.env })
  }

  console.log('\n✅ Seed complete')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
