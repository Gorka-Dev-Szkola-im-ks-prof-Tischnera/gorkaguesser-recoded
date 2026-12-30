/**
 * Shared plumbing for the battle-pass seeds (prisma/seedSummerRewards.ts and
 * prisma/seedSeasonPlanLekcji.ts). Not a seed itself.
 *
 * Each season owns its own LevelReward rows, keyed by (season, requiredLevel)
 * (unique since migration 20261211003000_season_plan_lekcji). A seed writes its
 * track in place: the row for a level is updated, never recreated, so its id,
 * and every ClaimedReward pointing at it, survive a re-run. A level that drops
 * out of a track is retired with `retireReward`: deleted when nobody claimed
 * it, deactivated when somebody did. Other seasons' rows are never touched.
 */

import type { PrismaClient } from '../lib/generated/prisma/client'

export interface SeasonSpec {
  key: string
  name: string
  startsAt: Date
  /** Exclusive end: the first moment that is no longer this season. */
  endsAt: Date
}

/**
 * Create the Season row, or refresh its name and planned dates. Dates are
 * only moved while the season has not started yet (the admin season reset can
 * pull a season forward, and a re-seed must not push it back), and the end only
 * while it is not archived.
 */
export async function ensureSeason(prisma: PrismaClient, spec: SeasonSpec) {
  const row = await prisma.season.findUnique({ where: { key: spec.key } })
  if (!row) {
    const max = await prisma.season.aggregate({ _max: { number: true } })
    return prisma.season.create({
      data: {
        key: spec.key,
        name: spec.name,
        number: (max._max.number ?? 0) + 1,
        startsAt: spec.startsAt,
        startedAt: spec.startsAt,
        endsAt: spec.endsAt,
      },
    })
  }
  const now = new Date()
  return prisma.season.update({
    where: { id: row.id },
    data: {
      name: spec.name,
      ...(row.startsAt > now ? { startsAt: spec.startsAt, startedAt: spec.startsAt } : {}),
      ...(row.endedAt ? {} : { endsAt: spec.endsAt }),
    },
  })
}

/**
 * Retire a reward that is no longer on the track. Rows somebody already
 * claimed are deactivated instead of deleted, so the claim history (and the
 * ClaimedReward foreign key) stays intact.
 */
export async function retireReward(prisma: PrismaClient, id: number): Promise<'deleted' | 'deactivated'> {
  const claims = await prisma.claimedReward.count({ where: { rewardId: id } })
  if (claims > 0) {
    await prisma.levelReward.update({ where: { id }, data: { isActive: false } })
    return 'deactivated'
  }
  await prisma.levelReward.delete({ where: { id } })
  return 'deleted'
}

export type TrackRow =
  | { level: number; kind: 'item'; name: string; description: string; icon: string; itemId: number }
  | { level: number; kind: 'coins' | 'gems'; name: string; description: string; icon: string; value: number }

/** Write one season's track in place. Returns what changed. */
export async function writeTrack(prisma: PrismaClient, season: string, rows: TrackRow[]) {
  const levels = new Set<number>()
  for (const r of rows) {
    if (levels.has(r.level)) throw new Error(`Track ${season}: level ${r.level} twice`)
    levels.add(r.level)
  }

  const existing = await prisma.levelReward.findMany({ where: { season }, select: { id: true, requiredLevel: true } })
  const byLevel = new Map(existing.map((row) => [row.requiredLevel, row.id]))

  let created = 0
  let updated = 0
  let retired = 0

  for (const r of rows) {
    const data = r.kind === 'item'
      ? { name: r.name, description: r.description, icon: r.icon, rewardType: 'item', rewardValue: 0, rewardItemId: r.itemId, isActive: true }
      : { name: r.name, description: r.description, icon: r.icon, rewardType: r.kind, rewardValue: r.value, rewardItemId: null, isActive: true }
    const id = byLevel.get(r.level)
    if (id !== undefined) {
      await prisma.levelReward.update({ where: { id }, data })
      updated++
    } else {
      await prisma.levelReward.create({ data: { ...data, season, requiredLevel: r.level } })
      created++
    }
  }

  for (const row of existing) {
    if (levels.has(row.requiredLevel)) continue
    await retireReward(prisma, row.id)
    retired++
  }

  return { created, updated, retired }
}

export type CosmeticCategory = 'avatar_frame' | 'profile_theme' | 'title' | 'guess_pin' | 'font' | 'name_style' | 'sticker'

export interface CosmeticSpec {
  name: string
  description: string
  icon: string
  category: CosmeticCategory
  rarity: string
  price: number
  currency: 'coins' | 'gems'
  frameEffect?: string
  titleEffect?: string
  pinEffect?: string
  nameEffect?: string
  stickerId?: string
}

/**
 * Create or refresh a cosmetic of the season `season` (its key) as a shop item.
 * It is never a limited edition and never in the "Stała oferta": while the
 * season runs it comes and goes with the rotation (lib/shopRotation.ts), and
 * when the season is over it leaves the shop (lib/seasonItems.ts). An admin can
 * decide that it stays (`keepAfterSeason`), so a re-seed never writes that.
 * Matched by name, which is the lookup key everywhere else too.
 */
export async function upsertCosmetic(prisma: PrismaClient, season: string, spec: CosmeticSpec) {
  const shared = {
    seasonKey: season,
    description: spec.description,
    icon: spec.icon,
    category: spec.category,
    itemType: 'cosmetic',
    rarity: spec.rarity,
    price: spec.price,
    currency: spec.currency,
    isActive: true,
    isPermanent: false,
    isLimitedEdition: false,
    limitedUntil: null,
    frameEffect: spec.frameEffect ?? null,
    titleEffect: spec.titleEffect ?? null,
    pinEffect: spec.pinEffect ?? null,
    nameEffect: spec.nameEffect ?? null,
    stickerId: spec.stickerId ?? null,
  }
  const existing = await prisma.shopItem.findFirst({ where: { name: spec.name }, orderBy: { id: 'asc' } })
  if (existing) {
    if (existing.category !== spec.category) {
      throw new Error(`ShopItem "${spec.name}" exists as ${existing.category}, the seed wants ${spec.category}`)
    }
    return prisma.shopItem.update({ where: { id: existing.id }, data: shared })
  }
  return prisma.shopItem.create({ data: { name: spec.name, ...shared } })
}
