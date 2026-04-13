import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import path from 'path'

const dbPath = path.resolve(process.cwd(), 'prisma', 'gorkaguesser.db')
const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` })
const prisma = new PrismaClient({ adapter } as ConstructorParameters<typeof PrismaClient>[0])

const titles = [
  // ─── Shop titles ───────────────────────────────────────────────
  {
    name: 'Noob',
    description: 'Każdy zaczyna od czegoś.',
    icon: '🐣',
    category: 'title',
    itemType: 'title',
    rarity: 'common',
    price: 500,
    currency: 'coins',
    titleEffect: null,
    requiredLevel: 0,
    requiredGamesPlayed: 0,
    requiredTotalScore: 0,
    requiredDailyStreak: 0,
    rotationActive: true,
  },
  {
    name: 'Grinder',
    description: 'Grasz codziennie, i to widać.',
    icon: '⚙️',
    category: 'title',
    itemType: 'title',
    rarity: 'rare',
    price: 6000,
    currency: 'coins',
    titleEffect: 'shiny',
    requiredLevel: 10,
    requiredGamesPlayed: 50,
    requiredTotalScore: 0,
    requiredDailyStreak: 7,
    rotationActive: true,
  },
  {
    name: 'Detektyw',
    description: 'Żaden korytarz cię nie zaskoczy.',
    icon: '🔍',
    category: 'title',
    itemType: 'title',
    rarity: 'rare',
    price: 120,
    currency: 'gems',
    titleEffect: 'glow',
    requiredLevel: 15,
    requiredGamesPlayed: 40,
    requiredTotalScore: 0,
    requiredDailyStreak: 0,
    rotationActive: true,
  },
  {
    name: 'Master',
    description: 'Maestro map szkolnych.',
    icon: '🎓',
    category: 'title',
    itemType: 'title',
    rarity: 'epic',
    price: 250,
    currency: 'gems',
    titleEffect: 'glow',
    requiredLevel: 20,
    requiredGamesPlayed: 100,
    requiredTotalScore: 50000,
    requiredDailyStreak: 0,
    rotationActive: true,
  },
  {
    name: 'MVP',
    description: 'Most Valuable Player. Nie ma co dodać.',
    icon: '🏅',
    category: 'title',
    itemType: 'title',
    rarity: 'epic',
    price: 400,
    currency: 'gems',
    titleEffect: 'particles',
    requiredLevel: 20,
    requiredGamesPlayed: 75,
    requiredTotalScore: 75000,
    requiredDailyStreak: 0,
    rotationActive: true,
  },
  {
    name: 'Odkrywca',
    description: 'Zwiedził każdy zakamarek szkoły.',
    icon: '🧭',
    category: 'title',
    itemType: 'title',
    rarity: 'epic',
    price: 350,
    currency: 'gems',
    titleEffect: 'particles',
    requiredLevel: 20,
    requiredGamesPlayed: 60,
    requiredTotalScore: 0,
    requiredDailyStreak: 0,
    rotationActive: true,
  },
  {
    name: 'Nauczyciel',
    description: 'Wie o szkole więcej niż dyrektор.',
    icon: '🍎',
    category: 'title',
    itemType: 'title',
    rarity: 'epic',
    price: 300,
    currency: 'gems',
    titleEffect: 'glow',
    requiredLevel: 25,
    requiredGamesPlayed: 100,
    requiredTotalScore: 100000,
    requiredDailyStreak: 14,
    rotationActive: true,
  },
  {
    name: 'Legend',
    description: 'Imię wyryto w historii szkoły.',
    icon: '🌟',
    category: 'title',
    itemType: 'title',
    rarity: 'legendary',
    price: 300,
    currency: 'gems',
    titleEffect: 'rainbow',
    requiredLevel: 25,
    requiredGamesPlayed: 150,
    requiredTotalScore: 150000,
    requiredDailyStreak: 0,
    rotationActive: true,
  },
  {
    name: 'Conqueror',
    description: '30 dni z rzędu. Bez litości.',
    icon: '⚔️',
    category: 'title',
    itemType: 'title',
    rarity: 'legendary',
    price: 600,
    currency: 'gems',
    titleEffect: 'particles',
    requiredLevel: 30,
    requiredGamesPlayed: 250,
    requiredTotalScore: 300000,
    requiredDailyStreak: 30,
    rotationActive: true,
  },

  // ─── Limited edition — admin activates with limitedUntil ───────
  {
    name: 'Weteran',
    description: 'Byłeś tu od samego początku.',
    icon: '🎖️',
    category: 'title',
    itemType: 'title',
    rarity: 'rare',
    price: 0,
    currency: 'coins',
    titleEffect: 'shiny',
    requiredLevel: 0,
    requiredGamesPlayed: 0,
    requiredTotalScore: 0,
    requiredDailyStreak: 0,
    isLimitedEdition: true,
    rotationActive: false, // Admin activates manually at launch
    isActive: false,
  },

  // ─── Admin-given only — never purchasable ──────────────────────
  {
    name: 'Założyciel',
    description: 'Jeden z twórców tej historii.',
    icon: '👑',
    category: 'title',
    itemType: 'title',
    rarity: 'legendary',
    price: 0,
    currency: 'coins',
    titleEffect: 'rainbow',
    requiredLevel: 0,
    requiredGamesPlayed: 0,
    requiredTotalScore: 0,
    requiredDailyStreak: 0,
    rotationActive: false,
    isActive: false, // Grant via admin panel inventory only
  },
]

async function main() {
  console.log('🏷️  Seeding titles...')
  let created = 0
  let skipped = 0

  for (const t of titles) {
    const existing = await prisma.shopItem.findFirst({
      where: { name: t.name, category: 'title' },
    })
    if (existing) {
      console.log(`  ⏭  ${t.name} already exists`)
      skipped++
    } else {
      await prisma.shopItem.create({ data: t })
      console.log(`  ✅ ${t.name}`)
      created++
    }
  }

  console.log(`\nDone — ${created} created, ${skipped} skipped.`)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
