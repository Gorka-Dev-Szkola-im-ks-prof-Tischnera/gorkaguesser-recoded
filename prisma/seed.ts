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

  // Shop items
  const shopItems = [
    { name: 'Złota Ramka', description: 'Ekskluzywna złota ramka do avatara', icon: '🏅', category: 'avatar_frame', price: 5000, currency: 'coins' },
    { name: 'Diamentowa Ramka', description: 'Luksusowa diamentowa ramka', icon: '💎', category: 'avatar_frame', price: 100, currency: 'gems' },
    { name: 'Tęczowa Ramka', description: 'Kolorowa tęczowa ramka', icon: '🌈', category: 'avatar_frame', price: 3000, currency: 'coins', onSale: true, salePercent: 25, originalPrice: 4000 },
    { name: 'Ciemny Motyw', description: 'Elegancki ciemny motyw profilu', icon: '🌙', category: 'profile_theme', price: 2000, currency: 'coins' },
    { name: 'XP Boost x2', description: 'Podwój zdobywane XP na 24h', icon: '🚀', category: 'boost', price: 50, currency: 'gems' },
    { name: 'Coins Boost x1.5', description: 'Zwiększ zdobywane Coiny o 50% na 12h', icon: '💰', category: 'boost', price: 30, currency: 'gems', onSale: true, salePercent: 33, originalPrice: 45 },
    { name: 'Tytułek "Pro"', description: 'Odznaka PRO przy nicku', icon: '⭐', category: 'cosmetic', price: 10000, currency: 'coins' },
    { name: 'Animowany Avatar', description: 'Możliwość dodania GIF jako avatar', icon: '✨', category: 'cosmetic', price: 150, currency: 'gems' },
  ]

  for (const item of shopItems) {
    const existing = await prisma.shopItem.findFirst({ where: { name: item.name } })
    if (!existing) {
      await prisma.shopItem.create({ data: item })
    }
  }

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
