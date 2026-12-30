import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireAdmin, verifyStepUp } from '@/lib/adminAuth'
import { STEP_UP_PHRASES } from '@/features/admin/stepUpPhrases'
import { invalidateSeasonCache } from '@/lib/season'
import { seasonLabel } from '@/lib/seasonPass'
import { ROLL_TRANSACTION, rollSeason } from '@/lib/seasonRoll'

/** Why the season was not closed, in words for the admin. */
class Refusal extends Error {}

/** A season this young was started by its date, not by mistake: see below. */
const TOO_YOUNG_MS = 3 * 24 * 60 * 60 * 1000

/*
 * End the running season now and start the next one. Admin only, nothing here
 * can be undone, and it needs `confirm: true` plus the step-up
 * (lib/adminAuth.ts verifyStepUp): the admin's own password, or for an account
 * with no password (GorkaAPI only) a GorkaAPI login from the last 10 minutes
 * and the phrase typed out.
 *
 * Nobody has to press this when a season ends. On its first day a planned
 * season starts by itself and closes the one before (lib/seasonRoll.ts). This
 * is for ending a season earlier than planned, or one with nothing planned
 * after it. A season that has only just started is therefore refused: that is
 * an admin doing by hand what the date has already done, and it would throw
 * the new season away.
 *
 * In one transaction it:
 *   - closes the running season,
 *   - starts the next one: the next pre-seeded season (for example "Plan
 *     lekcji") is pulled forward to now, and only when none is seeded a plain
 *     numbered season is created,
 *   - runs the same roll as the date does: everybody who played goes into the
 *     archive of the closed season (SeasonLeaderboardEntry), then every
 *     account goes back to level 1, 0 XP and an empty pass.
 * `totalScore`, `gamesPlayed` and `wins` are all-time numbers and stay, like
 * coins, gems, items, claims, friends and classes. The new season's board
 * starts empty because it has no PlayerPeriodStat rows yet.
 *
 * The Sezon tab (features/admin/SeasonTab.tsx) sends { confirm: true, password }
 * or { confirm: true, phrase }. Take a backup first: /api/admin/season-export
 * downloads a zip of every player's numbers and the boards of past seasons.
 */
export async function POST(request: Request) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const bodySchema = z.object({
    confirm: z.literal(true),
    password: z.string().optional(),
    phrase: z.string().max(100).optional(),
  })
  let body: z.infer<typeof bodySchema>
  try {
    body = bodySchema.parse(await request.json())
  } catch {
    return NextResponse.json({ error: 'confirm: true i password (albo phrase) wymagane w body' }, { status: 400 })
  }

  const refused = await verifyStepUp(session, body, STEP_UP_PHRASES.seasonReset)
  if (refused) return refused

  try {
    const now = new Date()
    const { closing, next, archived } = await prisma.$transaction(async (tx) => {
      const closing = await tx.season.findFirst({
        where: { endedAt: null, startsAt: { lte: now } },
        orderBy: [{ startsAt: 'desc' }, { number: 'desc' }],
      })
      if (!closing) throw new Refusal('Nie ma trwającego sezonu do zamknięcia.')
      if (now.getTime() - closing.startsAt.getTime() < TOO_YOUNG_MS) {
        throw new Refusal(`${seasonLabel(closing.name || String(closing.number))} dopiero się zaczął. Nowy sezon rusza sam, więc nic nie trzeba tu robić. Zakończyć go da się po 3 dniach.`)
      }
      // Its own start comes first when that has not gone through yet, or the season before it would never get its archive.
      if (!closing.levelResetAt) await rollSeason(tx, closing, now)

      // Conditional close: a second reset racing this one matches no row.
      const closed = await tx.season.updateMany({ where: { id: closing.id, endedAt: null }, data: { endedAt: now } })
      if (closed.count !== 1) throw new Refusal('Ten sezon został już zamknięty. Odśwież stronę.')

      const planned = await tx.season.findFirst({
        where: { endedAt: null, startsAt: { gt: now } },
        orderBy: [{ startsAt: 'asc' }, { number: 'asc' }],
      })
      const starts = { startsAt: now, startedAt: now, levelResetAt: null }
      let next
      if (planned) {
        next = await tx.season.update({ where: { id: planned.id }, data: starts })
      } else {
        const max = await tx.season.aggregate({ _max: { number: true } })
        const number = (max._max.number ?? closing.number) + 1
        next = await tx.season.create({ data: { ...starts, number, key: `sezon-${number}`, name: String(number) } })
      }
      const rolled = await rollSeason(tx, next, now)
      return { closing, next, archived: rolled?.archived ?? 0 }
    }, ROLL_TRANSACTION)

    invalidateSeasonCache()
    console.info('[season reset]', { admin: session.user.id, closed: closing.key, started: next.key, archived })
    return NextResponse.json({
      success: true,
      closedSeason: closing.number,
      newSeason: next.number,
      closedKey: closing.key,
      newKey: next.key,
      closedName: seasonLabel(closing.name || String(closing.number)),
      newName: seasonLabel(next.name || String(next.number)),
      snapshotCount: archived,
    })
  } catch (err) {
    if (err instanceof Refusal) return NextResponse.json({ error: err.message }, { status: 409 })
    console.error('[season reset]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
