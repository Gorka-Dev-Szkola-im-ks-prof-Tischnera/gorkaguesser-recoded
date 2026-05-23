import { execSync } from 'node:child_process'
import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import bcrypt from 'bcryptjs'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

// Sibling seed scripts, run in dependency order:
//   shop (boosters + base items) → battle-pass rewards (references boosters and
//   owns the level 1–50 track) → quests.
const SEEDS = ['prisma/shopSeed.ts', 'prisma/seedSummerRewards.ts', 'prisma/seedQuests.ts']

async function main() {
  console.log('🌱 Seeding database...')

  // Admin user
  const adminPassword = await bcrypt.hash('G0rka!Admin#2026', 12)
  await prisma.user.upsert({
    where: { username: 'admin' },
    update: { passwordHash: adminPassword },
    create: {
      username: 'admin',
      email: 'admin@gorkaguesser.pl',
      passwordHash: adminPassword,
      isAdmin: true,
      level: 5,
      coins: 9999,
      gems: 999,
    },
  })

  // The battle-pass track (levels 1–50) is owned by seedSummerRewards.ts, so
  // level rewards are no longer defined inline here.
  for (const seed of SEEDS) {
    console.log(`\n▶ Running ${seed}…`)
    execSync(`npx tsx ${seed}`, { stdio: 'inherit', env: process.env })
  }

  console.log('\n✅ Seed complete')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
