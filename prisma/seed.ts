import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import bcrypt from 'bcryptjs'
import path from 'path'

const dbPath = path.resolve(process.cwd(), 'prisma', 'gorkaguesser.db')
const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` })
const prisma = new PrismaClient({ adapter } as ConstructorParameters<typeof PrismaClient>[0])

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

  // Level rewards
  const rewards = [
    { name: 'Bonus Startowy', description: 'Za osiągnięcie poziomu 2', icon: '🎁', requiredLevel: 2, rewardType: 'coins', rewardValue: 100 },
    { name: 'Pierwsze Diamenty', description: 'Za osiągnięcie poziomu 3', icon: '💎', requiredLevel: 3, rewardType: 'gems', rewardValue: 10 },
    { name: 'Bonus Coinów', description: 'Za osiągnięcie poziomu 5', icon: '💰', requiredLevel: 5, rewardType: 'coins', rewardValue: 500 },
    { name: 'Więcej Diamentów', description: 'Za osiągnięcie poziomu 10', icon: '💎', requiredLevel: 10, rewardType: 'gems', rewardValue: 25 },
    { name: 'Duży Bonus', description: 'Za osiągnięcie poziomu 15', icon: '🎉', requiredLevel: 15, rewardType: 'coins', rewardValue: 1000 },
    { name: 'Mega Nagroda', description: 'Za osiągnięcie poziomu 20', icon: '🏆', requiredLevel: 20, rewardType: 'coins', rewardValue: 2000 },
    { name: 'Legenda', description: 'Za osiągnięcie poziomu 25', icon: '👑', requiredLevel: 25, rewardType: 'gems', rewardValue: 50 },
    { name: 'Mistrz GórkaGuesser', description: 'Za osiągnięcie poziomu 30', icon: '⭐', requiredLevel: 30, rewardType: 'coins', rewardValue: 5000 },
  ]

  for (const r of rewards) {
    const existing = await prisma.levelReward.findFirst({ where: { requiredLevel: r.requiredLevel } })
    if (!existing) {
      await prisma.levelReward.create({ data: r })
    }
  }

  console.log('✅ Seed complete')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
