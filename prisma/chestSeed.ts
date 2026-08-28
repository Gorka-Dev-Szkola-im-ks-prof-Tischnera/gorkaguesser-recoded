/**
 * Chest seed — tiers and their drop tables.
 * Usage: npx tsx prisma/chestSeed.ts
 *
 * Idempotent: tiers are upserted by `key` and each tier's entries are replaced
 * wholesale, so re-running re-balances rather than duplicating. It never
 * touches `ChestOpening`, which is a ledger.
 *
 * ── THE ECONOMY RULE ────────────────────────────────────────────────────────
 * A coin-priced chest must have an expected coin value STRICTLY BELOW its
 * price. Otherwise buying chests prints money and every balance in the database
 * is wrong within a day. Only the gem-priced chest is allowed to be
 * coin-positive, because gems are not farmable with coins.
 *
 * This is asserted below and the seed refuses to write if it fails — the check
 * is the point, not the decoration.
 */

import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { expectedCoinValue, type DropEntry } from '../lib/chestRoll'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

type SeedEntry = Omit<DropEntry, 'id'>

interface SeedTier {
  key: string
  name: string
  rank: number
  hitsToOpen: number
  rollCount: number
  /** Coin price when sold in the shop; null = not purchasable with coins. */
  coinPrice: number | null
  entries: SeedEntry[]
}

const e = (
  kind: string,
  min: number,
  max: number,
  weight: number,
  rarity = 'common',
  extra: Partial<SeedEntry> = {},
): SeedEntry => ({
  kind, minAmount: min, maxAmount: max, weight, rarity,
  itemId: null, label: null, isGuaranteed: false, ...extra,
})

const TIERS: SeedTier[] = [
  {
    key: 'wood',
    name: 'Drewniana skrzynka',
    rank: 1,
    hitsToOpen: 3,
    rollCount: 3,
    coinPrice: 250,
    entries: [
      e('coins', 30, 60, 0, 'common', { isGuaranteed: true, label: 'Monety' }),
      e('coins', 20, 45, 300, 'common', { label: 'Monety' }),
      e('xp', 40, 90, 220, 'common', { label: 'XP' }),
      e('coins', 60, 110, 90, 'uncommon', { label: 'Garść monet' }),
      e('gems', 1, 2, 45, 'rare', { label: 'Gemy' }),
      e('xp', 150, 260, 30, 'rare', { label: 'Duże XP' }),
    ],
  },
  {
    key: 'silver',
    name: 'Srebrna skrzynka',
    rank: 2,
    hitsToOpen: 4,
    rollCount: 4,
    coinPrice: 900,
    entries: [
      e('coins', 90, 160, 0, 'uncommon', { isGuaranteed: true, label: 'Monety' }),
      e('coins', 60, 120, 300, 'common', { label: 'Monety' }),
      e('xp', 120, 220, 240, 'common', { label: 'XP' }),
      e('gems', 2, 4, 110, 'rare', { label: 'Gemy' }),
      e('coins', 180, 300, 70, 'rare', { label: 'Sakiewka' }),
      e('gems', 5, 8, 25, 'epic', { label: 'Garść gemów' }),
    ],
  },
  {
    key: 'gold',
    name: 'Złota skrzynka',
    rank: 3,
    hitsToOpen: 5,
    rollCount: 4,
    // Gem-priced: allowed to be coin-positive, since gems cannot be bought
    // with coins anywhere in the game.
    coinPrice: null,
    entries: [
      e('gems', 4, 7, 0, 'epic', { isGuaranteed: true, label: 'Gemy' }),
      e('coins', 250, 450, 260, 'rare', { label: 'Monety' }),
      e('xp', 300, 600, 200, 'rare', { label: 'XP' }),
      e('gems', 3, 6, 140, 'epic', { label: 'Gemy' }),
      e('coins', 600, 1000, 60, 'epic', { label: 'Skarb' }),
      e('gems', 10, 16, 20, 'legendary', { label: 'Skarbiec gemów' }),
    ],
  },
]

function assertEconomy() {
  const failures: string[] = []
  for (const tier of TIERS) {
    const entries: DropEntry[] = tier.entries.map((x, i) => ({ ...x, id: i + 1 }))
    const ev = expectedCoinValue(entries, tier.rollCount)
    if (tier.coinPrice === null) {
      console.log(`  ${tier.key.padEnd(7)} coin EV ${ev.toFixed(0).padStart(5)}  (gem-priced — no coin cap)`)
      continue
    }
    const ratio = ev / tier.coinPrice
    console.log(
      `  ${tier.key.padEnd(7)} coin EV ${ev.toFixed(0).padStart(5)} vs price ${tier.coinPrice}  →  ${(ratio * 100).toFixed(0)}% of price`,
    )
    if (ev >= tier.coinPrice) {
      failures.push(`${tier.key}: coin EV ${ev.toFixed(0)} >= price ${tier.coinPrice} — this chest prints money`)
    }
  }
  if (failures.length > 0) {
    console.error('\n❌ Economy check failed:')
    failures.forEach((f) => console.error('   ' + f))
    throw new Error('Refusing to seed a chest with non-negative coin EV.')
  }
}

async function main() {
  console.log('🎁 Seeding chest tiers...\n')
  assertEconomy()

  for (const tier of TIERS) {
    const row = await prisma.chestTier.upsert({
      where: { key: tier.key },
      update: {
        name: tier.name, rank: tier.rank,
        hitsToOpen: tier.hitsToOpen, rollCount: tier.rollCount, isActive: true,
      },
      create: {
        key: tier.key, name: tier.name, rank: tier.rank,
        hitsToOpen: tier.hitsToOpen, rollCount: tier.rollCount, isActive: true,
      },
    })

    // Replace the table wholesale so a re-seed re-balances instead of stacking
    // a second copy of every entry on top of the first.
    await prisma.chestDropEntry.deleteMany({ where: { tierId: row.id } })
    await prisma.chestDropEntry.createMany({
      data: tier.entries.map((x) => ({ ...x, tierId: row.id, isActive: true })),
    })
    console.log(`✓ ${tier.key} — ${tier.entries.length} drop entries`)
  }

  console.log('\n✅ Chest tiers seeded.')
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1 })
  .finally(() => prisma.$disconnect())
