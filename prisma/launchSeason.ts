/**
 * Runs in `npm start`, after the migrations and before the server: puts the
 * season "Plan lekcji" into a database that has never seen its seed.
 *
 * A deploy runs the migrations and nothing else, and no migration creates the
 * season. Its row, its 100 levels and its 88 things come from
 * prisma/seedSeasonPlanLekcji.ts, which finds boosts and chests by name among
 * what prisma/shopSeed.ts writes. If nobody ran the two by hand, 1 January 2027
 * would bring no season at all. So a start that finds the season missing, or
 * its track unfinished, runs them, shop first; every other start only asks two
 * questions. Both seeds update rows in place and never touch a claim.
 *
 * A failure is logged and the server starts anyway: the next start tries again.
 * `SEASON_SEED=off` leaves the seeds to you.
 */
import { spawnSync } from 'node:child_process'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../lib/generated/prisma/client'
import { SEASON_TRACK_LENGTH } from '../lib/seasonPass'

const SEASON = 'plan-lekcji'
const SEEDS = ['prisma/shopSeed.ts', 'prisma/seedSeasonPlanLekcji.ts']

async function whatIsMissing(): Promise<string | null> {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL!, max: 1 }) })
  try {
    const season = await prisma.season.findUnique({ where: { key: SEASON }, select: { id: true } })
    if (!season) return 'the season is not in the database'
    // Switched off counts too: an admin's choice is not a missing level, and the seeds would undo it.
    const levels = await prisma.levelReward.count({ where: { season: SEASON } })
    return levels < SEASON_TRACK_LENGTH ? `its pass has ${levels} of ${SEASON_TRACK_LENGTH} levels` : null
  } finally {
    await prisma.$disconnect()
  }
}

async function main() {
  if (process.env.SEASON_SEED === 'off') return
  const why = await whatIsMissing()
  if (!why) return
  console.log(`> Season ${SEASON}: ${why}, running its seeds`)
  for (const file of SEEDS) {
    const run = spawnSync('npx', ['tsx', file], { stdio: 'inherit', timeout: 120_000 })
    if (run.status !== 0) throw new Error(`${file} ended with ${run.status ?? run.signal}`)
  }
  const still = await whatIsMissing()
  console.log(still ? `> Season ${SEASON}: still not complete, ${still}` : `> Season ${SEASON}: ready`)
}

main().catch((e) => console.error(`> Season ${SEASON}: could not be prepared, the server starts without it.`, e))
