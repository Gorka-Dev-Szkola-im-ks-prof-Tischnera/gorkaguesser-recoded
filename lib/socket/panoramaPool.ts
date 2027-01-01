import { buildingOf, type PlanSpot } from '@/lib/constants'
import { prisma } from '@/lib/prisma'
import { MODE_RULES } from '@/lib/versusModes'
import type { RoomSettings } from '@/lib/versusTypes'

/**
 * Pick `n` random active panorama ids, excluding the (0, 0) placeholder and
 * anything in `exclude`.
 *
 * The one query every round-start / repick path shares: `create_room`,
 * `change_settings`, `startRound`'s elimination-mode overflow pick,
 * `quickMatch:join`, `bot_match:start` and `finishGame`'s play-again repick
 * all used to run this same `$queryRaw` inline, six verbatim copies of it.
 *
 * `exclude` is how an elimination game that runs past its first batch avoids
 * showing a panorama twice. If the exclusion empties the pool (a tiny dev
 * database), the pick falls back to the whole pool rather than stalling.
 */
export async function pickRandomPanoramaIds(n: number, exclude: number[] = []): Promise<number[]> {
  if (n <= 0) return []
  return panoramaSource.pick(n, exclude)
}

async function pickFromDatabase(n: number, exclude: number[]): Promise<number[]> {
  const skip = exclude.filter((id) => Number.isSafeInteger(id))
  if (skip.length > 0) {
    const selected = await prisma.$queryRaw<{ id: number }[]>`
      SELECT id FROM "Panorama"
      WHERE "isActive" = true AND NOT (x = 0 AND y = 0) AND NOT (id = ANY(${skip}::int[]))
      ORDER BY RANDOM() LIMIT ${n}
    `
    if (selected.length > 0) return selected.map((p) => p.id)
  }
  const selected = await prisma.$queryRaw<{ id: number }[]>`
    SELECT id FROM "Panorama" WHERE "isActive" = true AND NOT (x = 0 AND y = 0) ORDER BY RANDOM() LIMIT ${n}
  `
  return selected.map((p) => p.id)
}

/** What a round needs of a panorama: where it is, and which floors count. */
export interface RoundPanorama extends PlanSpot {
  id: number
  validFloors: string
}

/** Load one panorama for a round (startRound, resolveRound). */
export function loadRoundPanorama(id: number): Promise<RoundPanorama | null> {
  return panoramaSource.load(id)
}

/**
 * Where rounds get their panoramas. The database, always, on the server.
 * Swappable only so the headless mode test (lib/socket/modes/dev) can play
 * real matches on a database with no active panoramas without writing to it.
 */
export const panoramaSource: {
  pick: (n: number, exclude: number[]) => Promise<number[]>
  load: (id: number) => Promise<RoundPanorama | null>
} = {
  pick: pickFromDatabase,
  load: async (id) => {
    const found = await prisma.panorama.findUnique({
      where: { id },
      select: { id: true, x: true, y: true, floor: true, building: true, validFloors: true },
    })
    return found && { ...found, building: buildingOf(found.building) }
  },
}

/**
 * How many panoramas to pick up front for these settings. An uncapped
 * elimination game starts with a batch and tops up one at a time (never
 * repeating) once it runs past it.
 */
export const UNCAPPED_FIRST_BATCH = 10

export function panoramaCountFor(settings: Pick<RoomSettings, 'gamemode' | 'rounds'>): number {
  if (MODE_RULES[settings.gamemode]?.roundsAreCap && settings.rounds <= 0) return UNCAPPED_FIRST_BATCH
  return Math.max(1, settings.rounds)
}
