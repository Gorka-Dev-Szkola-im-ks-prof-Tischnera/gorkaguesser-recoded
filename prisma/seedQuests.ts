import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import path from 'path'

const dbPath = path.resolve(process.cwd(), 'prisma', 'gorkaguesser.db')
const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` })
const prisma = new PrismaClient({ adapter } as ConstructorParameters<typeof PrismaClient>[0])

const QUESTS = [
  // Daily — easy
  {
    title: 'Pierwsza gra',
    description: 'Zagraj 1 grę',
    type: 'daily',
    difficulty: 'easy',
    requirementType: 'play_games',
    requirementValue: 1,
    rewardXp: 50,
    rewardCoins: 25,
    rewardGems: 0,
  },
  // Daily — medium
  {
    title: 'Zdobywca',
    description: 'Zdobądź 800 pkt w jednej sesji',
    type: 'daily',
    difficulty: 'medium',
    requirementType: 'score_total',
    requirementValue: 800,
    rewardXp: 100,
    rewardCoins: 50,
    rewardGems: 0,
  },
  // Weekly — medium
  {
    title: 'Gracz tygodnia',
    description: 'Zagraj 5 gier w tym tygodniu',
    type: 'weekly',
    difficulty: 'medium',
    requirementType: 'play_games',
    requirementValue: 5,
    rewardXp: 200,
    rewardCoins: 100,
    rewardGems: 0,
  },
  // Weekly — hard
  {
    title: 'Mistrz tygodnia',
    description: 'Wygraj 3 gry w tym tygodniu',
    type: 'weekly',
    difficulty: 'hard',
    requirementType: 'win_games',
    requirementValue: 3,
    rewardXp: 350,
    rewardCoins: 150,
    rewardGems: 5,
  },
  // Permanent — easy
  {
    title: 'Pierwsze kroki',
    description: 'Zagraj 10 gier',
    type: 'permanent',
    difficulty: 'easy',
    requirementType: 'play_games',
    requirementValue: 10,
    rewardXp: 300,
    rewardCoins: 100,
    rewardGems: 0,
  },
  // Permanent — medium
  {
    title: 'Weteran',
    description: 'Zagraj 50 gier',
    type: 'permanent',
    difficulty: 'medium',
    requirementType: 'play_games',
    requirementValue: 50,
    rewardXp: 1000,
    rewardCoins: 300,
    rewardGems: 0,
  },
  // Permanent — hard
  {
    title: 'Legenda',
    description: 'Osiągnij poziom 20',
    type: 'permanent',
    difficulty: 'hard',
    requirementType: 'reach_level',
    requirementValue: 20,
    rewardXp: 500,
    rewardCoins: 200,
    rewardGems: 10,
  },
]

async function main() {
  for (const q of QUESTS) {
    await prisma.quest.upsert({
      where: { id: (await prisma.quest.findFirst({ where: { title: q.title, type: q.type } }))?.id ?? 0 },
      update: q,
      create: q,
    })
  }
  console.log(`Seeded ${QUESTS.length} quests.`)
}

main().catch(console.error).finally(() => prisma.$disconnect())
