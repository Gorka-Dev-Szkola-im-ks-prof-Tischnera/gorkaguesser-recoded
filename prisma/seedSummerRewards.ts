/**
 * Season "2026/2027" battle-pass seed: 100 levels, the track that runs until
 * season "Plan lekcji" (prisma/seedSeasonPlanLekcji.ts) starts on 2027-01-01.
 * Usage: npm run db:seed:rewards (also run by `npm run db:seed`).
 *
 * SAFE TO RE-RUN: idempotent and non-destructive. It never touches
 * ClaimedReward, and it writes its rows in place by (season, requiredLevel),
 * so their ids, and therefore every player's claim history, survive a re-seed
 * (the admin /api/admin/seed endpoint runs this live). Rows of other seasons
 * are never touched. Shared plumbing: prisma/seasonTrack.ts.
 *
 * Every cosmetic here is a shop item of this season too: it rotates through the
 * shop while the season runs and leaves it when the next one starts
 * (lib/seasonItems.ts). What the track borrows from the shop (SHOP_GRANTS:
 * boosts, chests, unlocks, five fonts) was sold before and belongs to no season.
 */

import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { SEASON_TRACK_LENGTH, seasonLabel } from '../lib/seasonPass'
import { ensureSeason, upsertCosmetic, writeTrack, type SeasonSpec, type TrackRow } from './seasonTrack'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

/** The season this track belongs to. Its end is the start of "Plan lekcji". */
const SEASON: SeasonSpec = {
  key: '2026-2027',
  name: '2026/2027',
  startsAt: new Date('2026-09-01T00:00:00+02:00'),
  // 1 January 2027, Warsaw time (UTC+1): 2026-12-31 23:00 UTC.
  endsAt: new Date('2027-01-01T00:00:00+01:00'),
}
const SEASON_LABEL = seasonLabel(SEASON.name)

/** Levels on the track. Set in lib/seasonPass.ts, which the level-rewards page
 *  (MAX_TIER) and the landing and earn copy read too. */
const TRACK_LENGTH = SEASON_TRACK_LENGTH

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
   - Levels 51 to 100 escalate: the second half hands out legendaries, the two
     animation unlocks and the gold chests, because that is the half nobody
     reaches by accident.
   - Past 50, every multiple of five carries an item except 95. The back half
     used to leave 75, 80 and 90 on plain gems, and those are three of the
     levels the UI draws its biggest cards for. 95 is the one that stays on
     currency, because it sits between the phoenix frame at 94 and a gold chest
     at 96, so it holds the back half's largest gem drop instead.
   - The guess pins (65, 75, 80) are the back half's own class, and the only
     reward on the track that is seen during a round rather than on a profile.
     Three escalating levels of one idea, on marquee slots, so the stretch from
     the midpoint to 80 has something to walk towards.
   ─────────────────────────────────────────────────────────────────────────── */

/** 19 avatar frames. frameEffect must be a key of FRAMES in components/avatarFrames.tsx. */
const FRAMES = [
  { level: 3,   name: 'Ramka Zorzy',        frameEffect: 'aurora',        icon: '🌌', rarity: 'uncommon',  price: 1500,  currency: 'coins' },
  { level: 8,   name: 'Ramka Szmaragdowa',  frameEffect: 'emerald_glow',  icon: '💚', rarity: 'uncommon',  price: 2500,  currency: 'coins' },
  { level: 13,  name: 'Ramka Sopli',        frameEffect: 'frost',         icon: '❄️', rarity: 'rare',      price: 4000,  currency: 'coins' },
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
  { level: 90,  name: 'Ramka Zaćmienia',    frameEffect: 'eclipse',       icon: '🌘', rarity: 'legendary', price: 550,   currency: 'gems' },
  { level: 94,  name: 'Ramka Feniksa',      frameEffect: 'phoenix',       icon: '🔥', rarity: 'legendary', price: 600,   currency: 'gems' },
  { level: 100, name: 'Ramka Mityczna',     frameEffect: 'mythic',        icon: '🏆', rarity: 'legendary', price: 900,   currency: 'gems' },
]

/** 11 profile backgrounds. name MUST equal a key of PROFILE_COVERS in lib/redesign/profileCovers.ts. */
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

/** 11 titles from the track (sold in the shop too). titleEffect must be one components/TitleBadge.tsx renders. */
const TITLES = [
  { level: 15, name: 'Kartograf',       icon: '🗺️', titleEffect: 'glow',      rarity: 'uncommon',  price: 4000,  currency: 'coins' },
  { level: 25, name: 'Bywalec',         icon: '🚪', titleEffect: 'shiny',     rarity: 'uncommon',  price: 5500,  currency: 'coins' },
  { level: 35, name: 'Tropiciel',       icon: '🧭', titleEffect: 'glow',      rarity: 'rare',      price: 7500,  currency: 'coins' },
  { level: 45, name: 'Weteran Sezonu',  icon: '🎖️', titleEffect: 'particles', rarity: 'epic',      price: 180,   currency: 'gems' },
  // ── Second half ──────────────────────────────────────────────────────────
  { level: 54, name: 'Zwiadowca',       icon: '🔭', titleEffect: 'glow',      rarity: 'rare',      price: 8500,  currency: 'coins' },
  { level: 60, name: 'Nawigator',       icon: '⛵', titleEffect: 'shiny',     rarity: 'rare',      price: 9500,  currency: 'coins' },
  { level: 70, name: 'Łowca Poziomów',  icon: '🏹', titleEffect: 'particles', rarity: 'epic',      price: 300,   currency: 'gems' },
  { level: 77, name: 'Kronikarz',       icon: '📜', titleEffect: 'shiny',     rarity: 'epic',      price: 320,   currency: 'gems' },
  { level: 85, name: 'Arcymistrz',      icon: '♛',  titleEffect: 'rainbow',   rarity: 'legendary', price: 450,   currency: 'gems' },
  { level: 92, name: 'Wyrocznia',       icon: '🔮', titleEffect: 'particles', rarity: 'legendary', price: 600,   currency: 'gems' },
  { level: 99, name: 'Legenda Sezonu',  icon: '🌟', titleEffect: 'rainbow',   rarity: 'legendary', price: 800,   currency: 'gems' },
]

/**
 * 3 guess pins. pinEffect must be a key of PINS in components/guessPins.tsx.
 *
 * The back half's own reward class, and the reason it exists: everything else
 * on this track is seen on a profile page, while the pin is seen every round by
 * the player and, on the versus result map, by everyone they played against.
 * All three sit on marquee levels on purpose.
 */
const GUESS_PINS = [
  { level: 65, name: 'Pinezka Kompasowa',   pinEffect: 'compass', icon: '🧭', rarity: 'rare',      price: 250, currency: 'gems' },
  { level: 75, name: 'Pinezka Sonarowa',    pinEffect: 'sonar',   icon: '📡', rarity: 'epic',      price: 400, currency: 'gems' },
  { level: 80, name: 'Pinezka Meteorytowa', pinEffect: 'meteor',  icon: '☄️', rarity: 'legendary', price: 650, currency: 'gems' },
]

/**
 * Rewards that hand over an item the shop already sells: boosts, chests,
 * fonts, unlocks. Matched by ShopItem.name, and a level whose item is missing
 * is left to the coin/gem filler rather than failing the seed.
 */
const SHOP_GRANTS = [
  { level: 6,  item: 'Coins Boost x1.5',   name: 'Coins Boost · Poziom 6',       icon: '💰', desc: 'Boost monet x1.5 za osiągnięcie poziomu 6.' },
  { level: 16, item: 'XP Boost x2',        name: 'XP Boost · Poziom 16',         icon: '🚀', desc: 'Boost XP x2 za osiągnięcie poziomu 16.' },
  { level: 26, item: 'Coins Boost x1.5',   name: 'Coins Boost · Poziom 26',      icon: '💰', desc: 'Boost monet x1.5 za osiągnięcie poziomu 26.' },
  { level: 30, item: 'Drewniana skrzynka', name: 'Drewniana skrzynka · Poz. 30', icon: '📦', desc: 'Skrzynka do otwarcia za osiągnięcie poziomu 30.' },
  { level: 36, item: 'XP Boost x2',        name: 'XP Boost · Poziom 36',         icon: '🚀', desc: 'Boost XP x2 za osiągnięcie poziomu 36.' },
  { level: 37, item: 'Orbitron',           name: 'Font Orbitron',                icon: '🔡', desc: `Futurystyczny font profilu. ${SEASON_LABEL}.` },
  { level: 43, item: 'Coins Boost x1.5',   name: 'Coins Boost · Poziom 43',      icon: '💰', desc: 'Boost monet x1.5 za osiągnięcie poziomu 43.' },
  { level: 48, item: 'XP Boost x2',        name: 'XP Boost · Poziom 48',         icon: '🚀', desc: 'Boost XP x2 za osiągnięcie poziomu 48.' },
  // ── Second half ──────────────────────────────────────────────────────────
  // 51 opens the profile up: the banner itself, then the animated avatar at 52,
  // and the animated banner at 76 closes the thread. It is also the gate
  // `Animowany baner` assumes: granting it here means a player reaches 76 with
  // a banner already set, instead of unlocking both in the same claim.
  { level: 51, item: 'Odblokowanie banera', name: 'Odblokowanie banera',         icon: '🖼️', desc: 'Ustaw własny baner profilu. Nagroda za poziom 51.' },
  { level: 52, item: 'Animowany avatar',   name: 'Animowany avatar',             icon: '✨', desc: 'Ustaw animowany GIF jako zdjęcie profilowe. Nagroda za poziom 52.' },
  { level: 57, item: 'Srebrna skrzynka',   name: 'Srebrna skrzynka · Poz. 57',   icon: '🎁', desc: 'Skrzynka do otwarcia za osiągnięcie poziomu 57.' },
  { level: 59, item: 'Coins Boost x1.5',   name: 'Coins Boost · Poziom 59',      icon: '💰', desc: 'Boost monet x1.5 za osiągnięcie poziomu 59.' },
  { level: 64, item: 'Cinzel',             name: 'Font Cinzel',                  icon: '🔡', desc: `Rzymski, monumentalny font profilu. ${SEASON_LABEL}.` },
  { level: 69, item: 'Exo 2',              name: 'Font Exo 2',                   icon: '🔡', desc: `Techniczny, szeroki font profilu. ${SEASON_LABEL}.` },
  { level: 71, item: 'XP Boost x2',        name: 'XP Boost · Poziom 71',         icon: '🚀', desc: 'Boost XP x2 za osiągnięcie poziomu 71.' },
  { level: 73, item: 'Srebrna skrzynka',   name: 'Srebrna skrzynka · Poz. 73',   icon: '🎁', desc: 'Skrzynka do otwarcia za osiągnięcie poziomu 73.' },
  { level: 76, item: 'Animowany baner',    name: 'Animowany baner',              icon: '🎬', desc: 'Ustaw animowany GIF jako baner profilu. Nagroda za poziom 76.' },
  { level: 83, item: 'Złota skrzynka',     name: 'Złota skrzynka · Poz. 83',     icon: '💰', desc: 'Złota skrzynka za osiągnięcie poziomu 83.' },
  { level: 84, item: 'Share Tech Mono',    name: 'Font Share Tech Mono',         icon: '🔡', desc: `Terminalowy font profilu. ${SEASON_LABEL}.` },
  { level: 88, item: 'XP Boost x2',        name: 'XP Boost · Poziom 88',         icon: '🚀', desc: 'Boost XP x2 za osiągnięcie poziomu 88.' },
  { level: 89, item: 'Bebas Neue',         name: 'Font Bebas Neue',              icon: '🔡', desc: `Plakatowy, wysoki font profilu. ${SEASON_LABEL}.` },
  { level: 93, item: 'Coins Boost x1.5',   name: 'Coins Boost · Poziom 93',      icon: '💰', desc: 'Boost monet x1.5 za osiągnięcie poziomu 93.' },
  { level: 96, item: 'Złota skrzynka',     name: 'Złota skrzynka · Poz. 96',     icon: '💰', desc: 'Złota skrzynka za osiągnięcie poziomu 96.' },
]

/**
 * The ten levels in the second half whose reward is deliberately currency.
 *
 * `fillerFor` below can no longer shape this half. Its gems ride on multiples
 * of five, and 95 is the only multiple of five left open past 50, so the curve
 * would pay the whole back half in coins and hand 95 the same 115 gems it gave
 * when there were five such levels sharing the load.
 *
 * These ten figures are a design decision rather than a curve, which is why
 * they are written out: a reward that reads as the output of a formula (2296,
 * rounded to 2300) does not read as a reward. They total 35 900 coins and 470
 * gems, against 49 500 and 505 from the curve; the difference is paid back,
 * several times over, by the thirteen levels that now hand an item instead.
 */
const CURRENCY: { level: number; kind: 'coins' | 'gems'; value: number }[] = [
  { level: 53, kind: 'coins', value: 3500 },
  { level: 56, kind: 'coins', value: 3800 },
  { level: 61, kind: 'coins', value: 4200 },
  { level: 63, kind: 'gems',  value: 120 },
  { level: 67, kind: 'coins', value: 4800 },
  { level: 78, kind: 'coins', value: 5600 },
  { level: 82, kind: 'coins', value: 6000 },
  { level: 86, kind: 'gems',  value: 150 },
  { level: 95, kind: 'gems',  value: 200 },
  { level: 98, kind: 'coins', value: 8000 },
]

const CURRENCY_BY_LEVEL = new Map(CURRENCY.map((c) => [c.level, c]))

/**
 * Currency filler for every level the tables above leave open.
 *
 * Levels 1 to 50 are still a curve: coins climb faster past the halfway mark,
 * because levels cost the same XP all the way up and a flat payout would make
 * level 90 feel worse than level 20 for the same effort. Gems land on the
 * fives, where the UI already draws a milestone. Past 50 the named figures in
 * `CURRENCY` take over, and a level listed in neither falls back to the curve
 * (which is what happens when a SHOP_GRANTS item is missing from the shop).
 */
function fillerFor(level: number): { kind: 'coins' | 'gems'; value: number } {
  const named = CURRENCY_BY_LEVEL.get(level)
  if (named) return { kind: named.kind, value: named.value }
  if (level % 5 === 0) return { kind: 'gems', value: 20 + Math.floor(level / 5) * 5 }
  const raw = 120 + level * 30 + Math.max(0, level - 50) * 22
  return { kind: 'coins', value: Math.round(raw / 10) * 10 }
}

const COSMETIC_COPY = {
  avatar_frame: `Ramka awatara z karnetu. ${SEASON_LABEL}.`,
  profile_theme: `Animowany motyw profilu z karnetu. ${SEASON_LABEL}.`,
  guess_pin: `Efekt pinezki na planie budynku. ${SEASON_LABEL}.`,
  title: `Tytuł z toru nagród. ${SEASON_LABEL}.`,
} as const

async function main() {
  console.log(`🌱 Seeding the ${SEASON_LABEL} battle pass (1 to ${TRACK_LENGTH})...`)

  const season = await ensureSeason(prisma, SEASON)
  const rewardsByLevel = new Map<number, TrackRow>()

  const cosmetic = async (
    category: keyof typeof COSMETIC_COPY,
    c: { level: number; name: string; icon: string; rarity: string; price: number; currency: string; frameEffect?: string; titleEffect?: string; pinEffect?: string },
    rewardCopy: string,
  ) => {
    const item = await upsertCosmetic(prisma, SEASON.key, {
      name: c.name,
      description: COSMETIC_COPY[category],
      icon: c.icon,
      category,
      rarity: c.rarity,
      price: c.price,
      currency: c.currency === 'gems' ? 'gems' : 'coins',
      frameEffect: c.frameEffect,
      titleEffect: c.titleEffect,
      pinEffect: c.pinEffect,
    })
    rewardsByLevel.set(c.level, {
      level: c.level, kind: 'item', name: c.name, icon: c.icon, itemId: item.id,
      description: `${rewardCopy} „${c.name}”. ${SEASON_LABEL}.`,
    })
  }

  for (const f of FRAMES) await cosmetic('avatar_frame', f, 'Ramka awatara')
  for (const b of BACKGROUNDS) await cosmetic('profile_theme', b, 'Motyw profilu')
  for (const p of GUESS_PINS) await cosmetic('guess_pin', p, 'Pinezka')
  for (const t of TITLES) await cosmetic('title', t, 'Tytuł')

  // Boosts, chests, fonts and unlocks: level rewards pointing at existing shop items
  for (const g of SHOP_GRANTS) {
    const shopItem = await prisma.shopItem.findFirst({ where: { name: g.item } })
    if (!shopItem) {
      console.warn(`  ⚠️  Shop item not found: ${g.item}; level ${g.level} falls back to currency`)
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
      name: `${kind === 'gems' ? 'Gemy' : 'Monety'} · Poziom ${level}`,
      description: `Za osiągnięcie poziomu ${level}. ${SEASON_LABEL}.`,
      icon: kind === 'gems' ? '💎' : '💰',
    })
  }

  const rows = [...rewardsByLevel.values()].sort((a, b) => a.level - b.level)
  const { created, updated, retired } = await writeTrack(prisma, season.key, rows)

  const itemCount = rows.filter((r) => r.kind === 'item').length
  const ownCosmetics = FRAMES.length + BACKGROUNDS.length + TITLES.length + GUESS_PINS.length
  console.log(
    `✅ Seeded ${rows.length} level rewards for season ${season.key} (1 to ${TRACK_LENGTH}): ` +
    `${FRAMES.length} frames, ${BACKGROUNDS.length} backgrounds, ${TITLES.length} titles, ` +
    `${GUESS_PINS.length} guess pins, ${itemCount - ownCosmetics} shop grants, rest coins/gems.`,
  )
  console.log(`   ${created} created, ${updated} updated, ${retired} retired; claim history untouched.`)
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1 })
  .finally(() => prisma.$disconnect())
