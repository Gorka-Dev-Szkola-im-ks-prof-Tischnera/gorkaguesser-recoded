import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { handleLevelUp } from '../lib/levelUtils'

const COINS_PER_SCORE_POINT = 0.1
const XP_PER_COIN = 1.0

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

async function main() {
  console.log('🔄 Migrating user levels to new XP formula (XP_MULTIPLIER=1.07, XP_PER_COIN=1.0)...')

  const users = await prisma.user.findMany({
    select: { id: true, username: true, totalScore: true, level: true, experience: true },
  })

  console.log(`Found ${users.length} users to migrate.`)

  let updated = 0
  for (const user of users) {
    const estimatedTotalXp = Math.floor(user.totalScore * COINS_PER_SCORE_POINT * XP_PER_COIN)
    const { newLevel, newXP } = handleLevelUp(1, 0, estimatedTotalXp)

    await prisma.user.update({
      where: { id: user.id },
      data: { level: newLevel, experience: newXP },
    })

    if (newLevel !== user.level) {
      console.log(`  ${user.username}: level ${user.level} → ${newLevel}`)
    }
    updated++
  }

  console.log(`✅ Migrated ${updated} users.`)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
