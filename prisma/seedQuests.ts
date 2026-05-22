import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

type QuestSeed = {
  title: string
  description: string
  type: 'daily' | 'weekly' | 'permanent'
  difficulty: 'easy' | 'medium' | 'hard'
  requirementType: string
  requirementValue: number
  rewardXp: number
  rewardCoins: number
  rewardGems: number
}

// Reward presets keyed by quest type + difficulty (weeklies pay more than dailies).
const REWARD = {
  daily:     { easy: { xp: 50,  coins: 25,  gems: 0 }, medium: { xp: 120, coins: 70,  gems: 0 }, hard: { xp: 250, coins: 130, gems: 3 } },
  weekly:    { easy: { xp: 200, coins: 100, gems: 2 }, medium: { xp: 320, coins: 160, gems: 4 }, hard: { xp: 550, coins: 280, gems: 10 } },
  permanent: { easy: { xp: 300, coins: 100, gems: 0 }, medium: { xp: 800, coins: 250, gems: 5 }, hard: { xp: 1500, coins: 500, gems: 15 } },
} as const

function q(
  type: QuestSeed['type'], difficulty: QuestSeed['difficulty'],
  requirementType: string, requirementValue: number,
  title: string, description: string,
): QuestSeed {
  const r = REWARD[type][difficulty]
  return { title, description, type, difficulty, requirementType, requirementValue, rewardXp: r.xp, rewardCoins: r.coins, rewardGems: r.gems }
}

// ── Permanent achievements (all assigned, never expire) ─────────────────────
const PERMANENT: QuestSeed[] = [
  q('permanent', 'easy',   'play_games',  10,  'Pierwsze kroki',  'Zagraj 10 gier'),
  q('permanent', 'medium', 'play_games',  50,  'Weteran',         'Zagraj 50 gier'),
  q('permanent', 'hard',   'play_games',  200, 'Maniak Górki',    'Zagraj 200 gier'),
  q('permanent', 'hard',   'reach_level', 25,  'Legenda Sezonu',  'Osiągnij poziom 25'),
  q('permanent', 'medium', 'win_games',   50,  'Zwycięzca',       'Wygraj 50 gier'),
  q('permanent', 'medium', 'play_versus', 25,  'Wojownik Versus', 'Rozegraj 25 gier w trybie Versus'),
]

// ── Daily pool (player gets a random subset each day) ───────────────────────
const DAILY: QuestSeed[] = [
  q('daily', 'easy',   'play_games',         1,    'Rozgrzewka',        'Zagraj 1 grę'),
  q('daily', 'easy',   'play_games',         3,    'Seria gier',        'Zagraj 3 gry'),
  q('daily', 'easy',   'earn_xp',            300,  'Zdobywca XP',       'Zdobądź 300 XP'),
  q('daily', 'easy',   'earn_coins',         200,  'Zbieracz monet',    'Zdobądź 200 monet'),
  q('daily', 'easy',   'win_games',          1,    'Pierwsza wygrana',  'Wygraj 1 grę'),
  q('daily', 'medium', 'win_games',          3,    'Dobra passa',       'Wygraj 3 gry'),
  q('daily', 'medium', 'score_session',      1500, 'Celny strzał',      'Zdobądź 1500 pkt w jednej grze'),
  q('daily', 'hard',   'score_session',      2000, 'Snajper',           'Zdobądź 2000 pkt w jednej grze'),
  q('daily', 'medium', 'play_with_modifier', 1,    'Utrudniacz',        'Zagraj 1 grę z aktywnym modyfikatorem'),
  q('daily', 'hard',   'play_with_modifier', 3,    'Hardcore',          'Zagraj 3 gry z aktywnym modyfikatorem'),
  q('daily', 'medium', 'play_versus',        1,    'Pojedynek dnia',    'Rozegraj 1 grę w trybie Versus'),
  q('daily', 'medium', 'earn_gems',          10,   'Łowca gemów',       'Zdobądź 10 gemów'),
]

// ── Weekly pool (player gets a random subset each week) ─────────────────────
const WEEKLY: QuestSeed[] = [
  q('weekly', 'medium', 'play_games',         15,    'Gracz tygodnia',     'Zagraj 15 gier w tym tygodniu'),
  q('weekly', 'hard',   'play_games',         30,    'Niestrudzony',       'Zagraj 30 gier w tym tygodniu'),
  q('weekly', 'medium', 'score_total',        12000, 'Kolekcjoner punktów','Zdobądź łącznie 12000 pkt'),
  q('weekly', 'medium', 'win_games',          10,    'Mistrz tygodnia',    'Wygraj 10 gier w tym tygodniu'),
  q('weekly', 'hard',   'win_games',          20,    'Niepokonany',        'Wygraj 20 gier w tym tygodniu'),
  q('weekly', 'medium', 'earn_xp',            3000,  'Pochłaniacz XP',     'Zdobądź 3000 XP w tym tygodniu'),
  q('weekly', 'hard',   'earn_xp',            6000,  'Maszyna XP',         'Zdobądź 6000 XP w tym tygodniu'),
  q('weekly', 'medium', 'earn_coins',         2000,  'Bogacz',             'Zdobądź 2000 monet w tym tygodniu'),
  q('weekly', 'hard',   'play_with_modifier', 10,    'Król utrudnień',     'Zagraj 10 gier z modyfikatorami'),
  q('weekly', 'medium', 'play_versus',        5,     'Rywalizacja',        'Rozegraj 5 gier w trybie Versus'),
  q('weekly', 'hard',   'play_versus',        10,    'Gladiator',          'Rozegraj 10 gier w trybie Versus'),
  q('weekly', 'hard',   'win_versus',         3,     'Pogromca',           'Wygraj 3 pojedynki Versus'),
  q('weekly', 'hard',   'score_session',      2200,  'Perfekcjonista',     'Zdobądź 2200 pkt w jednej grze'),
  q('weekly', 'medium', 'earn_gems',          50,    'Skarbnik',           'Zdobądź 50 gemów w tym tygodniu'),
]

const QUESTS = [...PERMANENT, ...DAILY, ...WEEKLY]

async function main() {
  // Deactivate any quests not present in the new pool (UserQuest rows stay intact).
  const titles = QUESTS.map((q) => q.title)
  await prisma.quest.updateMany({ where: { title: { notIn: titles } }, data: { isActive: false } })

  for (const quest of QUESTS) {
    const existing = await prisma.quest.findFirst({ where: { title: quest.title, type: quest.type } })
    if (existing) {
      await prisma.quest.update({ where: { id: existing.id }, data: { ...quest, isActive: true } })
    } else {
      await prisma.quest.create({ data: { ...quest, isActive: true } })
    }
  }
  console.log(`Seeded ${QUESTS.length} quests (${PERMANENT.length} permanent, ${DAILY.length} daily pool, ${WEEKLY.length} weekly pool).`)
}

main().catch(console.error).finally(() => prisma.$disconnect())
