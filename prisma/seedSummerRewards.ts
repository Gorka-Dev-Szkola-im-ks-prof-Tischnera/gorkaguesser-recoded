import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

const SUMMER_FRAMES = [
  { name: 'Ramka Letnia', description: 'Letnia ramka awatara z motywem słońca – Sezon Lato 2026.', icon: '🌞', frameEffect: 'summer', level: 7 },
  { name: 'Ramka Srebrna Letnia', description: 'Srebrna ramka z letnim połyskiem – Sezon Lato 2026.', icon: '🌊', frameEffect: 'silver_summer', level: 17 },
  { name: 'Ramka Złota Letnia', description: 'Złota ramka inspirowana letnim słońcem – Sezon Lato 2026.', icon: '☀️', frameEffect: 'gold_summer', level: 30 },
  { name: 'Ramka Diamentowa Letnia', description: 'Diamentowa ramka z letnim blaskiem – Sezon Lato 2026.', icon: '💎', frameEffect: 'diamond_summer', level: 38 },
  { name: 'Ramka Energetyczna Letnia', description: 'Energetyczna ramka z latem w tle – Sezon Lato 2026. Ekskluzywna.', icon: '⚡', frameEffect: 'energy_summer', level: 46 },
]

const SUMMER_BACKGROUNDS = [
  { name: 'Motyw Letni', description: 'Jasny letni motyw profilu z ciepłymi barwami – Sezon Lato 2026.', icon: '🏖️', level: 12 },
  { name: 'Motyw Zachód Słońca', description: 'Motyw profilu z pięknym zachodem słońca – Sezon Lato 2026.', icon: '🌅', level: 22 },
  { name: 'Motyw Niebiański', description: 'Niebiański motyw profilu – bezchmurne niebo Lata 2026.', icon: '☁️', level: 35 },
  { name: 'Motyw Neonowy Letni', description: 'Neonowy motyw z letnim klimatem – Sezon Lato 2026.', icon: '🌴', level: 42 },
  { name: 'Motyw Kosmiczny Letni', description: 'Kosmiczny motyw profilu z letnim akcentem – Sezon Lato 2026. Ekskluzywny.', icon: '🌌', level: 50 },
]

const COIN_GEM_REWARDS = [
  { name: 'Startowe Monety Letnie', description: 'Za osiągnięcie poziomu 5 w Sezonie Lato 2026.', icon: '💰', level: 5, type: 'coins', value: 300 },
  { name: 'Monety Letnie x500', description: 'Za osiągnięcie poziomu 10 w Sezonie Lato 2026.', icon: '💰', level: 10, type: 'coins', value: 500 },
  { name: 'Monety Letnie x1000', description: 'Za osiągnięcie poziomu 20 w Sezonie Lato 2026.', icon: '💰', level: 20, type: 'coins', value: 1000 },
  { name: 'Letnie Gemy', description: 'Za osiągnięcie poziomu 25 w Sezonie Lato 2026.', icon: '💎', level: 25, type: 'gems', value: 30 },
  { name: 'Monety Letnie x2000', description: 'Za osiągnięcie poziomu 32 w Sezonie Lato 2026.', icon: '💰', level: 32, type: 'coins', value: 2000 },
  { name: 'Gemy Środka Sezonu', description: 'Za osiągnięcie poziomu 40 w Sezonie Lato 2026.', icon: '💎', level: 40, type: 'gems', value: 50 },
  { name: 'Monety Letnie x3000', description: 'Za osiągnięcie poziomu 45 w Sezonie Lato 2026.', icon: '💰', level: 45, type: 'coins', value: 3000 },
  { name: 'Gemy Finałowe', description: 'Za osiągnięcie poziomu 48 w Sezonie Lato 2026.', icon: '💎', level: 48, type: 'gems', value: 75 },
  { name: 'Wielki Finał Monet', description: 'Za ukończenie Sezonu Lato 2026 – poziom 50.', icon: '🏆', level: 50, type: 'coins', value: 5000 },
]

const BOOSTER_REWARDS = [
  { level: 15, boosterName: 'XP Boost x2 (24h)', rewardName: 'XP Boost – Poziom 15', desc: 'Boost XP x2 za osiągnięcie poziomu 15.' },
  { level: 27, boosterName: 'XP Boost x2 (24h)', rewardName: 'XP Boost – Poziom 27', desc: 'Boost XP x2 za osiągnięcie poziomu 27.' },
  { level: 37, boosterName: 'Coins Boost x1.5 (12h)', rewardName: 'Coins Boost – Poziom 37', desc: 'Boost Coinów x1.5 za osiągnięcie poziomu 37.' },
  { level: 43, boosterName: 'Coins Boost x1.5 (12h)', rewardName: 'Coins Boost – Poziom 43', desc: 'Boost Coinów x1.5 za osiągnięcie poziomu 43.' },
  { level: 44, boosterName: 'XP Boost x2 (24h)', rewardName: 'XP Boost – Poziom 44', desc: 'Boost XP x2 za osiągnięcie poziomu 44.' },
  { level: 47, boosterName: 'Coins Boost x1.5 (12h)', rewardName: 'Coins Boost – Poziom 47', desc: 'Boost Coinów x1.5 za osiągnięcie poziomu 47.' },
  { level: 49, boosterName: 'XP Boost x2 (24h)', rewardName: 'XP Boost – Poziom 49', desc: 'Boost XP x2 za osiągnięcie poziomu 49.' },
]

async function upsertShopItem(data: {
  name: string; description: string; icon: string; category: string;
  rarity: string; frameEffect?: string; level: number;
}) {
  const existing = await prisma.shopItem.findFirst({ where: { name: data.name } })
  if (existing) return existing
  return prisma.shopItem.create({
    data: {
      name: data.name,
      description: data.description,
      icon: data.icon,
      category: data.category,
      itemType: 'cosmetic',
      rarity: data.rarity,
      price: 0,
      currency: 'coins',
      isPermanent: true,
      isActive: true,
      isLimitedEdition: true,
      ...(data.frameEffect ? { frameEffect: data.frameEffect } : {}),
    },
  })
}

async function main() {
  console.log('🌱 Seeding Summer 2026 rewards...')

  // Create summer frames
  for (const frame of SUMMER_FRAMES) {
    const rarity = frame.level >= 45 ? 'legendary' : frame.level >= 35 ? 'epic' : frame.level >= 25 ? 'rare' : 'uncommon'
    const item = await upsertShopItem({ name: frame.name, description: frame.description, icon: frame.icon, category: 'avatar_frame', rarity, frameEffect: frame.frameEffect, level: frame.level })

    const exists = await prisma.levelReward.findFirst({ where: { requiredLevel: frame.level, rewardItemId: item.id } })
    if (!exists) {
      await prisma.levelReward.create({
        data: { name: frame.name, description: frame.description, icon: frame.icon, requiredLevel: frame.level, rewardType: 'item', rewardValue: 0, rewardItemId: item.id },
      })
      console.log(`  ✓ Frame reward: ${frame.name} (level ${frame.level})`)
    }
  }

  // Create summer backgrounds
  for (const bg of SUMMER_BACKGROUNDS) {
    const rarity = bg.level >= 45 ? 'legendary' : bg.level >= 35 ? 'epic' : bg.level >= 25 ? 'rare' : 'uncommon'
    const item = await upsertShopItem({ name: bg.name, description: bg.description, icon: bg.icon, category: 'profile_theme', rarity, level: bg.level })

    const exists = await prisma.levelReward.findFirst({ where: { requiredLevel: bg.level, rewardItemId: item.id } })
    if (!exists) {
      await prisma.levelReward.create({
        data: { name: bg.name, description: bg.description, icon: bg.icon, requiredLevel: bg.level, rewardType: 'item', rewardValue: 0, rewardItemId: item.id },
      })
      console.log(`  ✓ Background reward: ${bg.name} (level ${bg.level})`)
    }
  }

  // Create coin/gem rewards
  for (const r of COIN_GEM_REWARDS) {
    const exists = await prisma.levelReward.findFirst({ where: { requiredLevel: r.level, name: r.name } })
    if (!exists) {
      await prisma.levelReward.create({
        data: { name: r.name, description: r.description, icon: r.icon, requiredLevel: r.level, rewardType: r.type, rewardValue: r.value },
      })
      console.log(`  ✓ ${r.type} reward: ${r.value} at level ${r.level}`)
    }
  }

  // Create booster rewards
  for (const br of BOOSTER_REWARDS) {
    const boosterItem = await prisma.shopItem.findFirst({ where: { name: br.boosterName } })
    if (!boosterItem) {
      console.warn(`  ⚠️  Booster shop item not found: ${br.boosterName} — skipping level ${br.level}`)
      continue
    }
    const exists = await prisma.levelReward.findFirst({ where: { requiredLevel: br.level, rewardItemId: boosterItem.id } })
    if (!exists) {
      await prisma.levelReward.create({
        data: { name: br.rewardName, description: br.desc, icon: '🚀', requiredLevel: br.level, rewardType: 'item', rewardValue: 0, rewardItemId: boosterItem.id },
      })
      console.log(`  ✓ Booster reward: ${br.rewardName} (level ${br.level})`)
    }
  }

  console.log('✅ Summer 2026 rewards seeded.')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
