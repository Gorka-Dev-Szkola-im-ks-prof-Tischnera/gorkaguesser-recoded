import { floorLabel, type Building, type Floor } from '@/lib/constants'
import { utcDayKey } from '@/lib/dayUtils'
import { prisma } from '@/lib/prisma'
import { PUZZLE_RECIPE } from '@/lib/puzzle'

/** Two weeks, the days built ahead among them. */
const DAYS = 14

export interface PuzzleDay {
  /** "2026-12-30", a day in UTC: that is when the puzzle changes */
  date: string
  place: string
  floor: string
  attempts: number
  ready: boolean
  /** cut by an older version of the generator */
  old: boolean
}

export interface PuzzleData {
  today: string
  days: PuzzleDay[]
}

/** The puzzles that are cut already, the newest day first. */
export async function loadPuzzle(): Promise<PuzzleData> {
  const rows = await prisma.dailyPuzzle.findMany({
    orderBy: { date: 'desc' },
    take: DAYS,
    select: { date: true, generatedAt: true, recipe: true, panorama: { select: { name: true, floor: true, building: true } }, _count: { select: { attempts: true } } },
  })
  return {
    today: utcDayKey(),
    days: rows.map((r) => ({
      date: r.date,
      place: r.panorama.name,
      floor: floorLabel(r.panorama.building as Building, r.panorama.floor as Floor),
      attempts: r._count.attempts,
      ready: r.generatedAt !== null,
      old: r.recipe < PUZZLE_RECIPE,
    })),
  }
}
