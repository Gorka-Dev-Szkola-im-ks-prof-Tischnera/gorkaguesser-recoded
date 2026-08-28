/**
 * Season "Lato 2026" battle-pass seed.
 * SAFE TO RE-RUN: this script is idempotent and non-destructive. It never
 * touches ClaimedReward, and it matches existing LevelReward rows by
 * requiredLevel so their ids — and therefore every player's claim history —
 * survive a re-seed (the admin /api/admin/seed endpoint runs this live).
 */

import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

// ── Season "Lato 2026" — battle pass track, capped at level 50 ──────────────
// Exactly ONE reward per level (the battle-pass UI maps rewards by requiredLevel).

// 10 avatar frames. frameEffect must match a key in components/UserAvatar.tsx RING_BG.
const FRAMES = [
  { level: 3,  name: 'Ramka Zorzy',        frameEffect: 'aurora',        icon: '🌌', rarity: 'uncommon',  price: 1500,  currency: 'coins' },
  { level: 8,  name: 'Ramka Szmaragdowa',  frameEffect: 'emerald_glow',  icon: '💚', rarity: 'uncommon',  price: 2500,  currency: 'coins' },
  { level: 13, name: 'Ramka Lodowa',       frameEffect: 'frost',         icon: '❄️', rarity: 'rare',      price: 4000,  currency: 'coins' },
  { level: 18, name: 'Ramka Gwiezdna',     frameEffect: 'starfield',     icon: '✨', rarity: 'rare',      price: 5500,  currency: 'coins' },
  { level: 23, name: 'Ramka Złota Lux',    frameEffect: 'gold_lux',      icon: '👑', rarity: 'rare',      price: 7000,  currency: 'coins' },
  { level: 28, name: 'Ramka Szkarłatna',   frameEffect: 'crimson_flare', icon: '🔥', rarity: 'epic',      price: 120,   currency: 'gems' },
  { level: 33, name: 'Ramka Mgławicy',     frameEffect: 'nebula',        icon: '🌠', rarity: 'epic',      price: 160,   currency: 'gems' },
  { level: 39, name: 'Ramka Otchłani',     frameEffect: 'void',          icon: '🌑', rarity: 'epic',      price: 200,   currency: 'gems' },
  { level: 44, name: 'Ramka Pryzmatu',     frameEffect: 'prism',         icon: '🌈', rarity: 'legendary', price: 300,   currency: 'gems' },
  { level: 50, name: 'Ramka Słoneczna',    frameEffect: 'solar',         icon: '☀️', rarity: 'legendary', price: 500,   currency: 'gems' },
]

// 5 profile backgrounds. name MUST equal a key in lib/profileThemes.ts THEMES.
const BACKGROUNDS = [
  { level: 11, name: 'Gwiezdny Pył',        icon: '🌟', rarity: 'uncommon',  price: 3000, currency: 'coins' },
  { level: 21, name: 'Głębia Oceanu',       icon: '🌊', rarity: 'rare',      price: 6000, currency: 'coins' },
  { level: 31, name: 'Zorza Polarna',       icon: '🌌', rarity: 'epic',      price: 150,  currency: 'gems' },
  { level: 41, name: 'Neonowa Siatka',      icon: '🟪', rarity: 'epic',      price: 220,  currency: 'gems' },
  { level: 47, name: 'Kosmiczna Mgławica',  icon: '🌠', rarity: 'legendary', price: 350,  currency: 'gems' },
]

// Booster rewards (reference existing shop boost items by name).
const BOOSTERS = [
  // These match ShopItem.name exactly. The duration was dropped from those
  // names precisely so changing how long a boost lasts is no longer a rename
  // that silently orphans every one of these rows.
  { level: 6,  boosterName: 'Coins Boost x1.5', rewardName: 'Coins Boost — Poziom 6',  desc: 'Boost monet x1.5 za osiągnięcie poziomu 6.' },
  { level: 16, boosterName: 'XP Boost x2',      rewardName: 'XP Boost — Poziom 16',     desc: 'Boost XP x2 za osiągnięcie poziomu 16.' },
  { level: 26, boosterName: 'Coins Boost x1.5', rewardName: 'Coins Boost — Poziom 26',  desc: 'Boost monet x1.5 za osiągnięcie poziomu 26.' },
  { level: 36, boosterName: 'XP Boost x2',      rewardName: 'XP Boost — Poziom 36',     desc: 'Boost XP x2 za osiągnięcie poziomu 36.' },
  { level: 43, boosterName: 'Coins Boost x1.5', rewardName: 'Coins Boost — Poziom 43',  desc: 'Boost monet x1.5 za osiągnięcie poziomu 43.' },
  { level: 48, boosterName: 'XP Boost x2',      rewardName: 'XP Boost — Poziom 48',     desc: 'Boost XP x2 za osiągnięcie poziomu 48.' },
]

type Reward =
  | { level: number; kind: 'item'; name: string; description: string; icon: string; itemId: number }
  | { level: number; kind: 'coins' | 'gems'; name: string; description: string; icon: string; value: number }

async function upsertCosmetic(data: {
  name: string; icon: string; category: 'avatar_frame' | 'profile_theme'
  rarity: string; price: number; currency: string; frameEffect?: string
}) {
  const description =
    data.category === 'avatar_frame'
      ? `Ekskluzywna ramka awatara — Sezon Lato 2026.`
      : `Animowany motyw profilu — Sezon Lato 2026.`
  const existing = await prisma.shopItem.findFirst({ where: { name: data.name } })
  if (existing) {
    return prisma.shopItem.update({
      where: { id: existing.id },
      data: {
        description, icon: data.icon, category: data.category, rarity: data.rarity,
        price: data.price, currency: data.currency, isActive: true, isPermanent: true,
        ...(data.frameEffect ? { frameEffect: data.frameEffect } : {}),
      },
    })
  }
  return prisma.shopItem.create({
    data: {
      name: data.name, description, icon: data.icon, category: data.category,
      itemType: 'cosmetic', rarity: data.rarity, price: data.price, currency: data.currency,
      isPermanent: true, isActive: true, isLimitedEdition: true,
      ...(data.frameEffect ? { frameEffect: data.frameEffect } : {}),
    },
  })
}

// Retires a reward that is no longer part of the track. Rows somebody has
// already claimed are deactivated instead of deleted, so the claim history (and
// the ClaimedReward foreign key pointing at them) stays intact.
async function retireReward(id: number): Promise<'deleted' | 'deactivated'> {
  const claims = await prisma.claimedReward.count({ where: { rewardId: id } })
  if (claims > 0) {
    await prisma.levelReward.update({ where: { id }, data: { isActive: false } })
    return 'deactivated'
  }
  await prisma.levelReward.delete({ where: { id } })
  return 'deleted'
}

async function main() {
  console.log('🌱 Seeding Season "Lato 2026" battle pass (1–50)...')

  const rewardsByLevel = new Map<number, Reward>()

  // Frames → buyable shop items + level rewards
  for (const f of FRAMES) {
    const item = await upsertCosmetic({ name: f.name, icon: f.icon, category: 'avatar_frame', rarity: f.rarity, price: f.price, currency: f.currency, frameEffect: f.frameEffect })
    rewardsByLevel.set(f.level, { level: f.level, kind: 'item', name: f.name, description: `Ramka awatara „${f.name}” — Sezon Lato 2026.`, icon: f.icon, itemId: item.id })
  }

  // Backgrounds → buyable shop items + level rewards
  for (const b of BACKGROUNDS) {
    const item = await upsertCosmetic({ name: b.name, icon: b.icon, category: 'profile_theme', rarity: b.rarity, price: b.price, currency: b.currency })
    rewardsByLevel.set(b.level, { level: b.level, kind: 'item', name: b.name, description: `Motyw profilu „${b.name}” — Sezon Lato 2026.`, icon: b.icon, itemId: item.id })
  }

  // Boosters → level rewards pointing at existing shop boost items
  for (const br of BOOSTERS) {
    const boosterItem = await prisma.shopItem.findFirst({ where: { name: br.boosterName } })
    if (!boosterItem) {
      console.warn(`  ⚠️  Booster shop item not found: ${br.boosterName} — skipping level ${br.level}`)
      continue
    }
    rewardsByLevel.set(br.level, { level: br.level, kind: 'item', name: br.rewardName, description: br.desc, icon: '🚀', itemId: boosterItem.id })
  }

  // Fill every remaining level 1–50 with coins (or gems on multiples of 5)
  for (let level = 1; level <= 50; level++) {
    if (rewardsByLevel.has(level)) continue
    if (level % 5 === 0) {
      const value = 15 + (level / 5) * 5 // 20 → 60
      rewardsByLevel.set(level, { level, kind: 'gems', name: `Gemy — Poziom ${level}`, description: `Za osiągnięcie poziomu ${level} w Sezonie Lato 2026.`, icon: '💎', value })
    } else {
      const value = Math.round((100 + level * 30) / 10) * 10 // ~130 → ~1570
      rewardsByLevel.set(level, { level, kind: 'coins', name: `Monety — Poziom ${level}`, description: `Za osiągnięcie poziomu ${level} w Sezonie Lato 2026.`, icon: '💰', value })
    }
  }

  // Write the track back in place. requiredLevel carries no unique constraint,
  // so we look rows up by level ourselves and update-or-create instead of
  // wiping the table — recreating rows would orphan every ClaimedReward.
  const existing = await prisma.levelReward.findMany({ orderBy: { id: 'asc' } })
  const byLevel = new Map<number, typeof existing>()
  for (const row of existing) {
    const bucket = byLevel.get(row.requiredLevel)
    if (bucket) bucket.push(row)
    else byLevel.set(row.requiredLevel, [row])
  }

  let created = 0
  let updated = 0
  let retired = 0

  for (let level = 1; level <= 50; level++) {
    const r = rewardsByLevel.get(level)!
    const data = r.kind === 'item'
      ? { name: r.name, description: r.description, icon: r.icon, requiredLevel: r.level, rewardType: 'item', rewardValue: 0, rewardItemId: r.itemId, isActive: true }
      : { name: r.name, description: r.description, icon: r.icon, requiredLevel: r.level, rewardType: r.kind, rewardValue: r.value, rewardItemId: null, isActive: true }

    // Oldest row for the level wins — it is the one existing claims point at.
    const [keep, ...duplicates] = byLevel.get(level) ?? []
    if (keep) {
      await prisma.levelReward.update({ where: { id: keep.id }, data })
      updated++
    } else {
      await prisma.levelReward.create({ data })
      created++
    }
    // A previous run could have left more than one row on this level.
    for (const dup of duplicates) {
      await retireReward(dup.id)
      retired++
    }
  }

  // Levels that dropped out of the seed list (e.g. a track that used to be longer).
  for (const [level, rows] of byLevel) {
    if (level >= 1 && level <= 50) continue
    for (const row of rows) {
      await retireReward(row.id)
      retired++
    }
  }

  console.log(`✅ Seeded ${rewardsByLevel.size} level rewards (1–50): ${FRAMES.length} frames, ${BACKGROUNDS.length} backgrounds, ${BOOSTERS.length} boosters, rest coins/gems.`)
  console.log(`   ${created} created, ${updated} updated, ${retired} retired — claim history untouched.`)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
