/**
 * Season "2026/2027" battle-pass seed — 100 levels.
 *
 * SAFE TO RE-RUN: this script is idempotent and non-destructive. It never
 * touches ClaimedReward, and it matches existing LevelReward rows by
 * requiredLevel so their ids — and therefore every player's claim history —
 * survive a re-seed (the admin /api/admin/seed endpoint runs this live).
 *
 * The track used to stop at 50. Extending it is a seed change and nothing
 * else: LevelReward carries no cap, `handleLevelUp` already runs to 10 000,
 * and the page reads its length from MAX_TIER. What did need designing is the
 * shape of the back half — see the comment on the reward tables below.
 */

import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

/** Levels on the track. Keep in step with MAX_TIER in app/(app)/level-rewards/page.tsx. */
const TRACK_LENGTH = 100

/* ── The track ───────────────────────────────────────────────────────────────
   Exactly ONE reward per level (the battle-pass UI maps rewards by
   requiredLevel), and the marquee slots are placed on purpose:

   - A cosmetic never lands more than 7 levels after the last one, so no stretch
     of the track is pure currency.
   - Every level ending in 0 or 5 is a milestone in the UI, so the biggest items
     sit there or one either side of it.
   - Frames and themes of the same element are paired across the halves (storm
     frame at 62, storm theme at 72; runic 81 / 79; the mythic set closes at
     97 and 100), so finishing the run leaves you with sets rather than a pile.
   - Levels 51–100 escalate: the second half hands out legendaries, the two
     animation unlocks and the gold chests, because that is the half nobody
     reaches by accident.
   ─────────────────────────────────────────────────────────────────────────── */

/** 18 avatar frames. frameEffect must be a key of FRAMES in components/avatarFrames.tsx. */
const FRAMES = [
  { level: 3,   name: 'Ramka Zorzy',        frameEffect: 'aurora',        icon: '🌌', rarity: 'uncommon',  price: 1500,  currency: 'coins' },
  { level: 8,   name: 'Ramka Szmaragdowa',  frameEffect: 'emerald_glow',  icon: '💚', rarity: 'uncommon',  price: 2500,  currency: 'coins' },
  { level: 13,  name: 'Ramka Lodowa',       frameEffect: 'frost',         icon: '❄️', rarity: 'rare',      price: 4000,  currency: 'coins' },
  { level: 18,  name: 'Ramka Gwiezdna',     frameEffect: 'starfield',     icon: '✨', rarity: 'rare',      price: 5500,  currency: 'coins' },
  { level: 23,  name: 'Ramka Złota Lux',    frameEffect: 'gold_lux',      icon: '👑', rarity: 'rare',      price: 7000,  currency: 'coins' },
  { level: 28,  name: 'Ramka Szkarłatna',   frameEffect: 'crimson_flare', icon: '🔥', rarity: 'epic',      price: 120,   currency: 'gems' },
  { level: 33,  name: 'Ramka Mgławicy',     frameEffect: 'nebula',        icon: '🌠', rarity: 'epic',      price: 160,   currency: 'gems' },
  { level: 39,  name: 'Ramka Otchłani',     frameEffect: 'void',          icon: '🌑', rarity: 'epic',      price: 200,   currency: 'gems' },
  { level: 44,  name: 'Ramka Pryzmatu',     frameEffect: 'prism',         icon: '🌈', rarity: 'legendary', price: 300,   currency: 'gems' },
  { level: 50,  name: 'Ramka Słoneczna',    frameEffect: 'solar',         icon: '☀️', rarity: 'legendary', price: 500,   currency: 'gems' },
  // ── Second half ──────────────────────────────────────────────────────────
  { level: 55,  name: 'Ramka Przypływu',    frameEffect: 'tide',          icon: '🌊', rarity: 'rare',      price: 9000,  currency: 'coins' },
  { level: 62,  name: 'Ramka Burzy',        frameEffect: 'storm',         icon: '⚡', rarity: 'epic',      price: 220,   currency: 'gems' },
  { level: 68,  name: 'Ramka Kwitnąca',     frameEffect: 'bloom',         icon: '🌸', rarity: 'epic',      price: 260,   currency: 'gems' },
  { level: 74,  name: 'Ramka Magmowa',      frameEffect: 'magma',         icon: '🌋', rarity: 'epic',      price: 300,   currency: 'gems' },
  { level: 81,  name: 'Ramka Runiczna',     frameEffect: 'runic',         icon: '🪬', rarity: 'legendary', price: 400,   currency: 'gems' },
  { level: 87,  name: 'Ramka Kwantowa',     frameEffect: 'quantum',       icon: '⚛️', rarity: 'legendary', price: 480,   currency: 'gems' },
  { level: 94,  name: 'Ramka Feniksa',      frameEffect: 'phoenix',       icon: '🔥', rarity: 'legendary', price: 600,   currency: 'gems' },
  { level: 100, name: 'Ramka Mityczna',     frameEffect: 'mythic',        icon: '🏆', rarity: 'legendary', price: 900,   currency: 'gems' },
]

/** 11 profile backgrounds. name MUST equal a key of THEMES in lib/profileThemes.ts. */
const BACKGROUNDS = [
  { level: 11, name: 'Gwiezdny Pył',          icon: '🌟', rarity: 'uncommon',  price: 3000,  currency: 'coins' },
  { level: 21, name: 'Głębia Oceanu',         icon: '🌊', rarity: 'rare',      price: 6000,  currency: 'coins' },
  { level: 31, name: 'Zorza Polarna',         icon: '🌌', rarity: 'epic',      price: 150,   currency: 'gems' },
  { level: 41, name: 'Neonowa Siatka',        icon: '🟪', rarity: 'epic',      price: 220,   currency: 'gems' },
  { level: 47, name: 'Kosmiczna Mgławica',    icon: '🌠', rarity: 'legendary', price: 350,   currency: 'gems' },
  // ── Second half ──────────────────────────────────────────────────────────
  { level: 58, name: 'Wulkaniczna Otchłań',   icon: '🌋', rarity: 'rare',      price: 8000,  currency: 'coins' },
  { level: 66, name: 'Cyfrowy Deszcz',        icon: '🟩', rarity: 'epic',      price: 240,   currency: 'gems' },
  { level: 72, name: 'Burzowy Front',         icon: '⛈️', rarity: 'epic',      price: 280,   currency: 'gems' },
  { level: 79, name: 'Runiczna Komnata',      icon: '🪨', rarity: 'legendary', price: 380,   currency: 'gems' },
  { level: 91, name: 'Złoty Świt',            icon: '🌅', rarity: 'legendary', price: 520,   currency: 'gems' },
  { level: 97, name: 'Mityczny Panteon',      icon: '🏛️', rarity: 'legendary', price: 750,   currency: 'gems' },
]

/** 8 season-exclusive titles. titleEffect must be one components/TitleBadge.tsx renders. */
const TITLES = [
  { level: 15, name: 'Kartograf',       icon: '🗺️', titleEffect: 'glow',      rarity: 'uncommon',  price: 4000,  currency: 'coins' },
  { level: 25, name: 'Bywalec',         icon: '🚪', titleEffect: 'shiny',     rarity: 'uncommon',  price: 5500,  currency: 'coins' },
  { level: 35, name: 'Tropiciel',       icon: '🧭', titleEffect: 'glow',      rarity: 'rare',      price: 7500,  currency: 'coins' },
  { level: 45, name: 'Weteran Sezonu',  icon: '🎖️', titleEffect: 'particles', rarity: 'epic',      price: 180,   currency: 'gems' },
  { level: 60, name: 'Nawigator',       icon: '⛵', titleEffect: 'shiny',     rarity: 'rare',      price: 9500,  currency: 'coins' },
  { level: 70, name: 'Łowca Poziomów',  icon: '🏹', titleEffect: 'particles', rarity: 'epic',      price: 300,   currency: 'gems' },
  { level: 85, name: 'Arcymistrz',      icon: '♛',  titleEffect: 'rainbow',   rarity: 'legendary', price: 450,   currency: 'gems' },
  { level: 99, name: 'Legenda Sezonu',  icon: '🌟', titleEffect: 'rainbow',   rarity: 'legendary', price: 800,   currency: 'gems' },
]

/**
 * Rewards that hand over an item the shop already sells — boosts, chests,
 * fonts, unlocks. Matched by ShopItem.name, and a level whose item is missing
 * is left to the coin/gem filler rather than failing the seed.
 */
const SHOP_GRANTS = [
  { level: 6,  item: 'Coins Boost x1.5',   name: 'Coins Boost — Poziom 6',      icon: '💰', desc: 'Boost monet x1.5 za osiągnięcie poziomu 6.' },
  { level: 16, item: 'XP Boost x2',        name: 'XP Boost — Poziom 16',        icon: '🚀', desc: 'Boost XP x2 za osiągnięcie poziomu 16.' },
  { level: 26, item: 'Coins Boost x1.5',   name: 'Coins Boost — Poziom 26',     icon: '💰', desc: 'Boost monet x1.5 za osiągnięcie poziomu 26.' },
  { level: 30, item: 'Drewniana skrzynka', name: 'Drewniana skrzynka — Poz. 30', icon: '📦', desc: 'Skrzynka do otwarcia za osiągnięcie poziomu 30.' },
  { level: 36, item: 'XP Boost x2',        name: 'XP Boost — Poziom 36',        icon: '🚀', desc: 'Boost XP x2 za osiągnięcie poziomu 36.' },
  { level: 37, item: 'Orbitron',           name: 'Font Orbitron',                icon: '🔡', desc: 'Futurystyczny font profilu — Sezon 2026/2027.' },
  { level: 43, item: 'Coins Boost x1.5',   name: 'Coins Boost — Poziom 43',     icon: '💰', desc: 'Boost monet x1.5 za osiągnięcie poziomu 43.' },
  { level: 48, item: 'XP Boost x2',        name: 'XP Boost — Poziom 48',        icon: '🚀', desc: 'Boost XP x2 za osiągnięcie poziomu 48.' },
  // ── Second half ──────────────────────────────────────────────────────────
  { level: 52, item: 'Animowany avatar',   name: 'Animowany avatar',             icon: '✨', desc: 'Ustaw animowany GIF jako zdjęcie profilowe. Nagroda za poziom 52.' },
  { level: 57, item: 'Srebrna skrzynka',   name: 'Srebrna skrzynka — Poz. 57',   icon: '🎁', desc: 'Skrzynka do otwarcia za osiągnięcie poziomu 57.' },
  { level: 64, item: 'Cinzel',             name: 'Font Cinzel',                  icon: '🔡', desc: 'Rzymski, monumentalny font profilu — Sezon 2026/2027.' },
  { level: 71, item: 'XP Boost x2',        name: 'XP Boost — Poziom 71',        icon: '🚀', desc: 'Boost XP x2 za osiągnięcie poziomu 71.' },
  { level: 76, item: 'Animowany baner',    name: 'Animowany baner',              icon: '🎬', desc: 'Ustaw animowany GIF jako baner profilu. Nagroda za poziom 76.' },
  { level: 83, item: 'Złota skrzynka',     name: 'Złota skrzynka — Poz. 83',     icon: '💰', desc: 'Złota skrzynka za osiągnięcie poziomu 83.' },
  { level: 89, item: 'Bebas Neue',         name: 'Font Bebas Neue',              icon: '🔡', desc: 'Plakatowy, wysoki font profilu — Sezon 2026/2027.' },
  { level: 93, item: 'Coins Boost x1.5',   name: 'Coins Boost — Poziom 93',     icon: '💰', desc: 'Boost monet x1.5 za osiągnięcie poziomu 93.' },
  { level: 96, item: 'Złota skrzynka',     name: 'Złota skrzynka — Poz. 96',     icon: '💰', desc: 'Złota skrzynka za osiągnięcie poziomu 96.' },
]

/**
 * Currency filler for every level the tables above leave open.
 *
 * Coins climb faster past the halfway mark: levels cost the same XP curve all
 * the way up, so a flat payout would make level 90 feel worse than level 20 for
 * the same effort. Gems land on the fives, where the UI already draws a
 * milestone.
 */
function fillerFor(level: number): { kind: 'coins' | 'gems'; value: number } {
  if (level % 5 === 0) return { kind: 'gems', value: 20 + Math.floor(level / 5) * 5 }
  const raw = 120 + level * 30 + Math.max(0, level - 50) * 22
  return { kind: 'coins', value: Math.round(raw / 10) * 10 }
}

type Reward =
  | { level: number; kind: 'item'; name: string; description: string; icon: string; itemId: number }
  | { level: number; kind: 'coins' | 'gems'; name: string; description: string; icon: string; value: number }

/** Creates or refreshes a cosmetic the season owns, and returns the ShopItem. */
async function upsertCosmetic(data: {
  name: string
  icon: string
  category: 'avatar_frame' | 'profile_theme' | 'title'
  rarity: string
  price: number
  currency: string
  frameEffect?: string
  titleEffect?: string
}) {
  const description =
    data.category === 'avatar_frame' ? 'Ekskluzywna ramka awatara — Sezon 2026/2027.'
    : data.category === 'profile_theme' ? 'Animowany motyw profilu — Sezon 2026/2027.'
    : 'Tytuł z toru nagród — Sezon 2026/2027.'

  const shared = {
    description,
    icon: data.icon,
    category: data.category,
    rarity: data.rarity,
    price: data.price,
    currency: data.currency,
    isActive: true,
    isPermanent: true,
    ...(data.frameEffect ? { frameEffect: data.frameEffect } : {}),
    ...(data.titleEffect ? { titleEffect: data.titleEffect } : {}),
  }

  const existing = await prisma.shopItem.findFirst({ where: { name: data.name } })
  if (existing) return prisma.shopItem.update({ where: { id: existing.id }, data: shared })
  return prisma.shopItem.create({
    data: { name: data.name, itemType: 'cosmetic', isLimitedEdition: true, ...shared },
  })
}

/**
 * Retires a reward that is no longer part of the track. Rows somebody has
 * already claimed are deactivated instead of deleted, so the claim history (and
 * the ClaimedReward foreign key pointing at them) stays intact.
 */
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
  console.log(`🌱 Seeding Season "2026/2027" battle pass (1–${TRACK_LENGTH})...`)

  const rewardsByLevel = new Map<number, Reward>()

  // Frames → buyable shop items + level rewards
  for (const f of FRAMES) {
    const item = await upsertCosmetic({ ...f, category: 'avatar_frame' })
    rewardsByLevel.set(f.level, {
      level: f.level, kind: 'item', name: f.name, icon: f.icon, itemId: item.id,
      description: `Ramka awatara „${f.name}” — Sezon 2026/2027.`,
    })
  }

  // Backgrounds → buyable shop items + level rewards
  for (const b of BACKGROUNDS) {
    const item = await upsertCosmetic({ ...b, category: 'profile_theme' })
    rewardsByLevel.set(b.level, {
      level: b.level, kind: 'item', name: b.name, icon: b.icon, itemId: item.id,
      description: `Motyw profilu „${b.name}” — Sezon 2026/2027.`,
    })
  }

  // Titles → buyable shop items + level rewards
  for (const t of TITLES) {
    const item = await upsertCosmetic({ ...t, category: 'title' })
    rewardsByLevel.set(t.level, {
      level: t.level, kind: 'item', name: t.name, icon: t.icon, itemId: item.id,
      description: `Tytuł „${t.name}” — Sezon 2026/2027.`,
    })
  }

  // Boosts, chests, fonts and unlocks → level rewards pointing at existing shop items
  for (const g of SHOP_GRANTS) {
    const shopItem = await prisma.shopItem.findFirst({ where: { name: g.item } })
    if (!shopItem) {
      console.warn(`  ⚠️  Shop item not found: ${g.item} — level ${g.level} falls back to currency`)
      continue
    }
    rewardsByLevel.set(g.level, {
      level: g.level, kind: 'item', name: g.name, description: g.desc, icon: g.icon, itemId: shopItem.id,
    })
  }

  // Fill every remaining level with coins (or gems on multiples of 5)
  for (let level = 1; level <= TRACK_LENGTH; level++) {
    if (rewardsByLevel.has(level)) continue
    const { kind, value } = fillerFor(level)
    rewardsByLevel.set(level, {
      level,
      kind,
      value,
      name: `${kind === 'gems' ? 'Gemy' : 'Monety'} — Poziom ${level}`,
      description: `Za osiągnięcie poziomu ${level} w Sezonie 2026/2027.`,
      icon: kind === 'gems' ? '💎' : '💰',
    })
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

  for (let level = 1; level <= TRACK_LENGTH; level++) {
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
    if (level >= 1 && level <= TRACK_LENGTH) continue
    for (const row of rows) {
      await retireReward(row.id)
      retired++
    }
  }

  const itemCount = [...rewardsByLevel.values()].filter((r) => r.kind === 'item').length
  console.log(
    `✅ Seeded ${rewardsByLevel.size} level rewards (1–${TRACK_LENGTH}): ` +
    `${FRAMES.length} frames, ${BACKGROUNDS.length} backgrounds, ${TITLES.length} titles, ` +
    `${itemCount - FRAMES.length - BACKGROUNDS.length - TITLES.length} shop grants, rest coins/gems.`,
  )
  console.log(`   ${created} created, ${updated} updated, ${retired} retired — claim history untouched.`)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
