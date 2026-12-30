/**
 * Season "Plan lekcji" (key plan-lekcji, 2027-01-01 to 2027-06-25): the season
 * row, its 100-level battle pass and every cosmetic on it as a shop item.
 * Usage: npm run db:seed:season (also run by `npm run db:seed`).
 *        npx tsx prisma/seedSeasonPlanLekcji.ts --dry   prints the track, no database.
 *
 * SAFE TO RE-RUN: idempotent and non-destructive. It writes its LevelReward
 * rows in place by (season, requiredLevel), so their ids and every claim
 * survive a re-seed; a level that leaves the track is retired with
 * `retireReward` (deactivated when somebody claimed it). Rows of other seasons,
 * and the season's dates once it has started, are left alone.
 *
 * The track: 88 cosmetics and 12 boost or chest levels.
 *   16 school frames, 20 tag titles, 16 nickname styles, 8 fonts,
 *   10 profile themes, 6 guess pins and 12 chat stickers.
 * Rarity climbs along the track, and the milestones carry the strongest items:
 * 10 Koszykarska (the first epic), 25 Nick: Złoto, 50 Samolocik, 75 Pinezka
 * Na Szóstkę, 100 Ramka Świadectwa next to the Świadectwo theme at 99.
 *
 * Every cosmetic is a shop item of this season too, priced by its rarity
 * (PRICES below): it rotates through the shop (lib/shopRotation.ts) and leaves
 * it when the next season starts (lib/seasonItems.ts).
 *
 * Imports only plain-data catalogs (no React, no 'use client'), so tsx runs it.
 */

import { PrismaClient } from '../lib/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { SEASON_TRACK_LENGTH, seasonLabel } from '../lib/seasonPass'
import { SCHOOL_FRAMES, type SchoolFrameKey } from '../components/frames/catalog'
import { TAG_STYLE_IDS, validateTitleName, type TagStyleId } from '../components/tags/tagStyles'
import { NAME_STYLES, type NameStyle } from '../lib/nameStyles'
import { SEASON_FONTS } from '../lib/shopFonts'
import { SEASON_THEMES } from '../lib/profileThemes'
import { SEASON_PINS } from '../components/pins/catalog'
import { CHAT_STICKERS, type ChatStickerId } from '../lib/chatStickers'
import {
  ensureSeason, upsertCosmetic, writeTrack,
  type CosmeticCategory, type CosmeticSpec, type SeasonSpec, type TrackRow,
} from './seasonTrack'

const PLAN_LEKCJI: SeasonSpec = {
  key: 'plan-lekcji',
  name: 'Plan lekcji',
  // Friday 1 January 2027, Warsaw time (winter, UTC+1): 2026-12-31 23:00 UTC.
  // Moved from 4 January by migration 20261212000000_season_starts_new_year,
  // which keeps a database the seed never reached in step with this value.
  startsAt: new Date('2027-01-01T00:00:00+01:00'),
  // Exclusive: the last day is Friday 25 June 2027 (summer, UTC+2).
  endsAt: new Date('2027-06-26T00:00:00+02:00'),
}
const SEASON_LABEL = seasonLabel(PLAN_LEKCJI.name)

type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'
const RARITIES: readonly Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary']

/* ── Prices ──────────────────────────────────────────────────────────────────
   Coins up to rare, gems from epic. A frame or pin is worth more than a chat
   sticker of the same rarity, because it is on show everywhere. */
type Price = { price: number; currency: 'coins' | 'gems' }
const c = (price: number): Price => ({ price, currency: 'coins' })
const g = (price: number): Price => ({ price, currency: 'gems' })

const PRICES: Record<CosmeticCategory, Record<Rarity, Price>> = {
  avatar_frame:  { common: c(1000), uncommon: c(2500), rare: c(6000), epic: g(250), legendary: g(450) },
  profile_theme: { common: c(2000), uncommon: c(3500), rare: c(6000), epic: g(180), legendary: g(300) },
  title:         { common: c(800),  uncommon: c(2500), rare: c(6000), epic: g(200), legendary: g(350) },
  font:          { common: c(1200), uncommon: c(2500), rare: c(5000), epic: g(120), legendary: g(200) },
  name_style:    { common: c(1500), uncommon: c(3000), rare: c(6000), epic: g(200), legendary: g(350) },
  guess_pin:     { common: c(2000), uncommon: c(4000), rare: g(250),  epic: g(400), legendary: g(650) },
  sticker:       { common: c(600),  uncommon: c(1200), rare: c(2500), epic: g(100), legendary: g(180) },
}

/* ── Rarity of the catalogs that do not carry one ─────────────────────────── */

const FRAME_RARITY: Record<SchoolFrameKey, Rarity> = {
  olowek: 'uncommon', tablica: 'uncommon',
  magnes: 'rare', zegar: 'rare', plecak: 'rare', dzwonek: 'rare', paleta: 'rare',
  koszykowka: 'epic', kolba: 'epic', globus: 'epic', cyrkiel: 'epic', sluchawki: 'epic',
  mikroskop: 'legendary', klawiatura: 'legendary', samolocik: 'legendary', swiadectwo: 'legendary',
}

const STICKERS: Record<ChatStickerId, { rarity: Rarity; icon: string }> = {
  gg: { rarity: 'common', icon: '🎮' },
  luz: { rarity: 'common', icon: '😎' },
  blisko: { rarity: 'common', icon: '🎯' },
  pudlo: { rarity: 'common', icon: '💨' },
  dzwonek: { rarity: 'uncommon', icon: '🔔' },
  kartkowka: { rarity: 'uncommon', icon: '📝' },
  gdzie: { rarity: 'uncommon', icon: '🗺️' },
  rewanz: { rarity: 'uncommon', icon: '🔁' },
  sciaga: { rarity: 'rare', icon: '🗒️' },
  pala: { rarity: 'rare', icon: '1️⃣' },
  brawo: { rarity: 'rare', icon: '🥇' },
  szostka: { rarity: 'epic', icon: '🏅' },
}

const NAME_ICON: Record<NameStyle['kind'], string> = { solid: '🖍️', gradient: '🌈', animated: '✨' }

/* ── The 20 titles: tags of at most 12 characters, every tag style used ───── */

interface SeasonTitle { name: string; icon: string; style: TagStyleId; rarity: Rarity; description: string }

const TITLES: readonly SeasonTitle[] = [
  { name: 'Śpioch',       icon: '😴', style: 'fala',      rarity: 'common',    description: 'Budzik dzwonił trzy razy. Lekcja zaczęła się bez Ciebie.' },
  { name: 'Lizus',        icon: '🍭', style: 'naklejka',  rarity: 'common',    description: 'Zawsze z jabłkiem dla pani od polskiego.' },
  { name: 'Kujon',        icon: '📚', style: 'marker',    rarity: 'common',    description: 'Zeszyt zakreślony na żółto od okładki do okładki.' },
  { name: 'Ściągacz',     icon: '📝', style: 'tasma',     rarity: 'common',    description: 'Ściąga w piórniku, na linijce i pod gumką.' },
  { name: 'Spóźnialski',  icon: '⏰', style: 'pieczatka', rarity: 'uncommon',  description: 'Wchodzi po dzwonku, zawsze z nową wymówką.' },
  { name: 'Kapuś',        icon: '🤫', style: 'glitch',    rarity: 'uncommon',  description: 'Proszę pani, a on ściąga!' },
  { name: 'Tylna ławka',  icon: '🪑', style: 'tasma',     rarity: 'uncommon',  description: 'Ostatni rząd, najlepszy widok na całą klasę.' },
  { name: 'Wagarowicz',   icon: '🏃', style: 'dvd',       rarity: 'uncommon',  description: 'Na apelu go nie było. Na boisku był.' },
  { name: 'Pod tablicą',  icon: '🧑‍🏫', style: 'kreda',     rarity: 'uncommon',  description: 'Wywołany do odpowiedzi. Kreda w ręce, pustka w głowie.' },
  { name: 'Zero z matmy', icon: '➗', style: 'pieczatka', rarity: 'rare',      description: 'Ułamki to wróg, kalkulator to najlepszy przyjaciel.' },
  { name: 'Zakuwacz',     icon: '🧠', style: 'marker',    rarity: 'rare',      description: 'Cała książka w jedną noc przed sprawdzianem.' },
  { name: 'Ściemniacz',   icon: '🙄', style: 'glitch',    rarity: 'rare',      description: 'Pies zjadł mi zadanie. Naprawdę.' },
  { name: 'Kopiuj-wklej', icon: '📋', style: 'pixel',     rarity: 'rare',      description: 'Referat z internetu, razem z reklamami.' },
  { name: 'Laborant',     icon: '🧪', style: 'neon',      rarity: 'rare',      description: 'Tylko trochę się zadymiło. Pracownia stoi.' },
  { name: 'Zgłaszam się', icon: '✋', style: 'neon',      rarity: 'epic',      description: 'Ręka w górze, zanim pani skończy pytanie.' },
  { name: 'Szczęściarz',  icon: '🍀', style: 'dvd',       rarity: 'epic',      description: 'Nie uczył się, a trafiło jedyne pytanie, które umiał.' },
  { name: 'Król przerwy', icon: '👑', style: 'chrom',     rarity: 'epic',      description: 'Pierwszy w sklepiku, ostatni na lekcji.' },
  { name: 'Szóstkowicz',  icon: '🏅', style: 'kreda',     rarity: 'epic',      description: 'Szóstki zbiera jak naklejki do albumu.' },
  { name: 'Prymus',       icon: '🎓', style: 'chrom',     rarity: 'legendary', description: 'Pasek na świadectwie i zdjęcie w gablocie przy wejściu.' },
  { name: 'Olimpijczyk',  icon: '🥇', style: 'fala',      rarity: 'legendary', description: 'Finał olimpiady i spokój od kartkówek do końca roku.' },
]

/* ── Boosts and chests: existing shop items, looked up by name ────────────── */

const GRANTS: Record<number, string> = {
  4: 'Coins Boost x1.5',
  13: 'XP Boost x2',
  21: 'Drewniana skrzynka',
  29: 'Coins Boost x1.5',
  38: 'XP Boost x2',
  46: 'Srebrna skrzynka',
  54: 'XP Boost x2',
  63: 'Srebrna skrzynka',
  71: 'Coins Boost x1.5',
  79: 'XP Boost x2',
  88: 'Złota skrzynka',
  96: 'Złota skrzynka',
}
const GRANT_ICON: Record<string, string> = {
  'Coins Boost x1.5': '💰', 'XP Boost x2': '🚀',
  'Drewniana skrzynka': '📦', 'Srebrna skrzynka': '🎁', 'Złota skrzynka': '👑',
}

/* ── The track ───────────────────────────────────────────────────────────────
   `kind:id`, where id is the catalog key (frame, name style, pin, sticker) or
   the ShopItem name (title, font, theme). Boost and chest levels are GRANTS. */

const TRACK: Record<number, string> = {
  1: 'name:rozowy', 2: 'title:Śpioch', 3: 'sticker:gg', 5: 'theme:Zeszyt w kratkę',
  6: 'font:Caveat', 7: 'name:zolty', 8: 'title:Lizus', 9: 'sticker:luz', 10: 'frame:koszykowka',
  11: 'name:limonkowy', 12: 'title:Kujon', 14: 'name:cyjan', 15: 'pin:kreda',
  16: 'sticker:blisko', 17: 'name:pomaranczowy', 18: 'font:VT323', 19: 'title:Ściągacz', 20: 'theme:Tablica kredowa',
  22: 'sticker:pudlo', 23: 'name:fioletowy', 24: 'title:Spóźnialski', 25: 'name:zloto',
  26: 'sticker:dzwonek', 27: 'name:zachod', 28: 'font:Permanent Marker', 30: 'frame:olowek',
  31: 'theme:Pracownia chemiczna', 32: 'title:Kapuś', 33: 'sticker:kartkowka', 34: 'title:Tylna ławka', 35: 'pin:cyrkiel',
  36: 'font:Bungee', 37: 'name:laguna', 39: 'sticker:gdzie', 40: 'frame:tablica',
  41: 'title:Wagarowicz', 42: 'sticker:rewanz', 43: 'name:jagoda', 44: 'font:Silkscreen', 45: 'theme:Boisko',
  47: 'title:Pod tablicą', 48: 'title:Zero z matmy', 49: 'frame:magnes', 50: 'frame:samolocik',
  51: 'sticker:sciaga', 52: 'theme:Biblioteka', 53: 'name:cukierek', 55: 'pin:kolba',
  56: 'font:Press Start 2P', 57: 'title:Zakuwacz', 58: 'frame:zegar', 59: 'title:Ściemniacz', 60: 'frame:plecak',
  61: 'sticker:pala', 62: 'theme:Pracownia komputerowa', 64: 'title:Kopiuj-wklej', 65: 'frame:dzwonek',
  66: 'name:blekit', 67: 'font:Rubik Mono One', 68: 'pin:koszykowka', 69: 'sticker:brawo', 70: 'theme:Mapa świata',
  72: 'title:Laborant', 73: 'frame:paleta', 74: 'title:Zgłaszam się', 75: 'pin:szostka',
  76: 'frame:kolba', 77: 'name:tecza', 78: 'theme:Korytarz nocą', 80: 'frame:globus',
  81: 'title:Szczęściarz', 82: 'sticker:szostka', 83: 'font:Monoton', 84: 'pin:samolocik', 85: 'frame:cyrkiel',
  86: 'title:Król przerwy', 87: 'name:holo', 89: 'theme:Zimowa Górka', 90: 'frame:sluchawki',
  91: 'title:Szóstkowicz', 92: 'title:Prymus', 93: 'name:zorza', 94: 'title:Olimpijczyk', 95: 'frame:mikroskop',
  97: 'name:disko', 98: 'frame:klawiatura', 99: 'theme:Świadectwo', 100: 'frame:swiadectwo',
}

/** What a cosmetic on the track becomes: the shop item and the reward copy. */
interface Placed { level: number; spec: CosmeticSpec; rewardCopy: string }

const NO_POLISH_NOTE = ' Bez polskich liter: ą, ę, ł i reszta pokażą się zwykłym fontem.'

function resolve(level: number, ref: string): Placed {
  const sep = ref.indexOf(':')
  const kind = ref.slice(0, sep)
  const id = ref.slice(sep + 1)
  const priced = (category: CosmeticCategory, rarity: Rarity) => ({ category, rarity, ...PRICES[category][rarity] })
  const fail = (): never => { throw new Error(`Level ${level}: unknown ${kind} "${id}"`) }

  switch (kind) {
    case 'frame': {
      const f = SCHOOL_FRAMES.find((x) => x.key === id) ?? fail()
      return {
        level, rewardCopy: 'Ramka awatara',
        spec: { name: f.name, description: f.blurb, icon: f.icon, frameEffect: f.key, ...priced('avatar_frame', FRAME_RARITY[f.key]) },
      }
    }
    case 'title': {
      const t = TITLES.find((x) => x.name === id) ?? fail()
      return {
        level, rewardCopy: 'Tytuł',
        spec: { name: t.name, description: t.description, icon: t.icon, titleEffect: t.style, ...priced('title', t.rarity) },
      }
    }
    case 'name': {
      const n = NAME_STYLES.find((x) => x.id === id) ?? fail()
      return {
        level, rewardCopy: 'Styl nicku',
        spec: { name: n.shopName, description: n.blurb, icon: NAME_ICON[n.kind], nameEffect: n.id, ...priced('name_style', n.rarity) },
      }
    }
    case 'font': {
      const f = SEASON_FONTS.find((x) => x.name === id) ?? fail()
      return {
        level, rewardCopy: 'Font profilu',
        spec: { name: f.name, description: f.blurb + (f.polish ? '' : NO_POLISH_NOTE), icon: '🔡', ...priced('font', f.rarity) },
      }
    }
    case 'theme': {
      const t = SEASON_THEMES.find((x) => x.name === id) ?? fail()
      return {
        level, rewardCopy: 'Motyw profilu',
        spec: { name: t.name, description: t.description, icon: t.icon, ...priced('profile_theme', t.rarity) },
      }
    }
    case 'pin': {
      const p = SEASON_PINS.find((x) => x.pinEffect === id) ?? fail()
      return {
        level, rewardCopy: 'Pinezka',
        spec: { name: p.name, description: p.description, icon: p.icon, pinEffect: p.pinEffect, ...priced('guess_pin', p.rarity) },
      }
    }
    case 'sticker': {
      const s = CHAT_STICKERS.find((x) => x.id === id) ?? fail()
      const meta = STICKERS[s.id]
      return {
        level, rewardCopy: 'Naklejka',
        spec: {
          name: s.shopName, description: `Naklejka „${s.label}” do wysłania na czacie.`, icon: meta.icon,
          stickerId: s.id, ...priced('sticker', meta.rarity),
        },
      }
    }
    default:
      return fail()
  }
}

/** Build the track and check it against the plan. Throws on any mismatch. */
function buildPlanLekcjiTrack(): { cosmetics: Placed[]; grants: { level: number; item: string }[] } {
  const cosmetics: Placed[] = []
  const grants: { level: number; item: string }[] = []

  for (let level = 1; level <= SEASON_TRACK_LENGTH; level++) {
    const ref = TRACK[level]
    const grant = GRANTS[level]
    if ((ref ? 1 : 0) + (grant ? 1 : 0) !== 1) throw new Error(`Level ${level}: needs exactly one reward`)
    if (grant) grants.push({ level, item: grant })
    else cosmetics.push(resolve(level, ref))
  }
  const extra = Object.keys({ ...TRACK, ...GRANTS }).map(Number).filter((l) => l < 1 || l > SEASON_TRACK_LENGTH)
  if (extra.length) throw new Error(`Levels off the track: ${extra.join(', ')}`)

  // Every catalog entry exactly once.
  const used = (category: CosmeticCategory) => cosmetics.filter((p) => p.spec.category === category)
  const expect = (category: CosmeticCategory, want: readonly string[], key: (s: CosmeticSpec) => string | undefined) => {
    const got = used(category).map((p) => key(p.spec) ?? '')
    const missing = want.filter((w) => !got.includes(w))
    const dupes = got.filter((x, i) => got.indexOf(x) !== i)
    if (got.length !== want.length || missing.length || dupes.length) {
      throw new Error(`${category}: ${got.length}/${want.length}, missing [${missing.join(', ')}], twice [${dupes.join(', ')}]`)
    }
  }
  expect('avatar_frame', SCHOOL_FRAMES.map((f) => f.key), (s) => s.frameEffect)
  expect('title', TITLES.map((t) => t.name), (s) => s.name)
  expect('name_style', NAME_STYLES.map((n) => n.id), (s) => s.nameEffect)
  expect('font', SEASON_FONTS.map((f) => f.name), (s) => s.name)
  expect('profile_theme', SEASON_THEMES.map((t) => t.name), (s) => s.name)
  expect('guess_pin', SEASON_PINS.map((p) => p.pinEffect), (s) => s.pinEffect)
  expect('sticker', CHAT_STICKERS.map((s) => s.id), (s) => s.stickerId)

  const counts = { frame: 16, title: 20, name: 16, font: 8, theme: 10, pin: 6, sticker: 12 }
  const got = {
    frame: used('avatar_frame').length, title: used('title').length, name: used('name_style').length,
    font: used('font').length, theme: used('profile_theme').length, pin: used('guess_pin').length,
    sticker: used('sticker').length,
  }
  for (const [k, n] of Object.entries(counts)) {
    if (got[k as keyof typeof got] !== n) throw new Error(`Expected ${n} ${k}, got ${got[k as keyof typeof got]}`)
  }
  if (cosmetics.length !== 88 || grants.length !== 12) throw new Error(`Expected 88 + 12, got ${cosmetics.length} + ${grants.length}`)

  // Titles: fit the tag, and every tag style is used at least once.
  for (const t of TITLES) {
    const v = validateTitleName(t.name)
    if (!v.ok) throw new Error(`Title "${t.name}": ${v.error}`)
  }
  const styles = new Set(TITLES.map((t) => t.style))
  const unused = TAG_STYLE_IDS.filter((s) => !styles.has(s))
  if (unused.length) throw new Error(`Tag styles never used: ${unused.join(', ')}`)

  // Boosts and chests spread evenly: no gap between two of them over 9 levels.
  const gl = grants.map((x) => x.level)
  for (let i = 1; i < gl.length; i++) {
    if (gl[i] - gl[i - 1] > 9) throw new Error(`Boost levels ${gl[i - 1]} and ${gl[i]} are too far apart`)
  }

  // Milestones carry the strongest items: epic at 10, legendary from 25 on.
  for (const [level, min] of [[10, 'epic'], [25, 'legendary'], [50, 'legendary'], [75, 'legendary'], [100, 'legendary']] as const) {
    const p = cosmetics.find((x) => x.level === level)
    if (!p || RARITIES.indexOf(p.spec.rarity as Rarity) < RARITIES.indexOf(min)) {
      throw new Error(`Milestone ${level} must be at least ${min}`)
    }
  }

  // Shop names are the lookup key, so they must be unique on the track.
  const names = cosmetics.map((p) => p.spec.name)
  const dupNames = names.filter((n, i) => names.indexOf(n) !== i)
  if (dupNames.length) throw new Error(`Duplicate shop names: ${dupNames.join(', ')}`)

  return { cosmetics, grants }
}

function rewardRow(p: Placed, itemId: number): TrackRow {
  return {
    level: p.level, kind: 'item', name: p.spec.name, icon: p.spec.icon, itemId,
    description: `${p.rewardCopy} „${p.spec.name}”. ${SEASON_LABEL}.`,
  }
}

/** Coins for a level whose boost or chest is missing from the shop. */
function fallbackRow(level: number): TrackRow {
  const value = 500 + level * 20
  return {
    level, kind: 'coins', value, icon: '💰',
    name: `Monety · Poziom ${level}`,
    description: `Za osiągnięcie poziomu ${level}. ${SEASON_LABEL}.`,
  }
}

function printDry() {
  const { cosmetics, grants } = buildPlanLekcjiTrack()
  const byLevel = new Map<number, string>()
  for (const p of cosmetics) {
    const price = `${p.spec.price} ${p.spec.currency === 'gems' ? 'gemów' : 'monet'}`
    byLevel.set(p.level, `${p.spec.category.padEnd(13)} ${p.spec.rarity.padEnd(9)} ${p.spec.name}  (${price})`)
  }
  for (const gr of grants) byLevel.set(gr.level, `${'grant'.padEnd(13)} ${''.padEnd(9)} ${gr.item}`)
  for (let level = 1; level <= SEASON_TRACK_LENGTH; level++) console.log(String(level).padStart(3), byLevel.get(level))
  console.log(`OK: ${cosmetics.length} cosmetics, ${grants.length} boosts and chests.`)
}

async function main() {
  const { cosmetics, grants } = buildPlanLekcjiTrack()
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
  const prisma = new PrismaClient({ adapter })
  try {
    console.log(`🌱 Seeding ${SEASON_LABEL} (${PLAN_LEKCJI.key}): season, shop items, ${SEASON_TRACK_LENGTH} levels...`)
    const season = await ensureSeason(prisma, PLAN_LEKCJI)

    const rows: TrackRow[] = []
    const perCategory = new Map<string, number>()
    for (const p of cosmetics) {
      const item = await upsertCosmetic(prisma, PLAN_LEKCJI.key, p.spec)
      rows.push(rewardRow(p, item.id))
      perCategory.set(p.spec.category, (perCategory.get(p.spec.category) ?? 0) + 1)
    }

    let missing = 0
    for (const gr of grants) {
      const item = await prisma.shopItem.findFirst({ where: { name: gr.item, isActive: true }, orderBy: { id: 'asc' } })
      if (!item) {
        console.warn(`  ⚠️  Shop item not found: ${gr.item}; level ${gr.level} falls back to coins (run db:seed:shop first)`)
        rows.push(fallbackRow(gr.level))
        missing++
        continue
      }
      rows.push({
        level: gr.level, kind: 'item', name: `${gr.item} · Poziom ${gr.level}`, icon: GRANT_ICON[gr.item] ?? '🎁',
        itemId: item.id, description: `Nagroda za poziom ${gr.level} karnetu. ${SEASON_LABEL}.`,
      })
    }

    rows.sort((a, b) => a.level - b.level)
    const { created, updated, retired } = await writeTrack(prisma, season.key, rows)
    console.log(`✅ Season ${season.key} (#${season.number}): ${rows.length} levels, ${created} created, ${updated} updated, ${retired} retired.`)
    console.log(`   Shop items: ${[...perCategory].map(([k, n]) => `${n} ${k}`).join(', ')}.`)
    console.log(`   Boosts and chests: ${grants.length - missing} of ${grants.length}${missing ? `, ${missing} fell back to coins` : ''}.`)
  } finally {
    await prisma.$disconnect()
  }
}

if (process.argv.includes('--dry')) {
  printDry()
} else {
  main().catch((e) => { console.error(e); process.exitCode = 1 })
}
