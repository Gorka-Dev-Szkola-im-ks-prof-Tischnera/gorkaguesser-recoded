import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireBot } from '@/lib/botAuth'
import { allowBotRead } from '@/lib/botRateLimit'
import { utcDayKey, nextUtcMidnight } from '@/lib/dayUtils'
import { currentSeasonSafe } from '@/lib/season'

export const dynamic = 'force-dynamic'

/**
 * One cheap call that tells the bot everything its `/status` command and its
 * rotating presence need: is the game up, which season is running, did today's
 * puzzle actually generate, and how many people are playing.
 *
 * `puzzle.available: false` is not an error here — it is the operational signal
 * that `scripts/generatePuzzle.ts` did not run for today, which is exactly what
 * a Discord status command should be able to surface.
 */

/**
 * Five counts is cheap once and expensive on repeat. The presence loop polls
 * every few minutes, but `/status` is a public command anyone can hammer, and
 * the Prisma pool is three connections wide. A minute of staleness costs a
 * status card nothing and keeps a bored player from starving the website.
 *
 * Shared across callers deliberately, and safe to be: every value in here is a
 * global aggregate — the live season, a headcount, today's puzzle date. No row
 * belongs to a particular player, so there is nothing here that could leak from
 * one to another. That is the only reason a module-level cache is acceptable on
 * a route handler; the per-player endpoints next door send `no-store` instead.
 */
let cache: { at: number; payload: unknown } | null = null
const CACHE_MS = 60_000

export async function GET(request: Request) {
  const denied = requireBot(request)
  if (denied) return denied
  if (!allowBotRead()) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 })

  const date = utcDayKey()

  if (cache && Date.now() - cache.at < CACHE_MS) {
    return NextResponse.json(cache.payload)
  }

  try {
    const [season, totalPlayers, activeToday, puzzle, linkedAccounts] = await Promise.all([
      currentSeasonSafe(),
      prisma.user.count({ where: { isBanned: false } }),
      // StreakDay is the play ledger, one row per player per UTC day, so this
      // counts people who actually played rather than people who opened a tab.
      prisma.streakDay.count({ where: { day: date } }),
      prisma.dailyPuzzle.findUnique({
        where: { date },
        select: { date: true, generatedAt: true, panorama: { select: { building: true } } },
      }),
      prisma.user.count({ where: { discordId: { not: null } } }),
    ])

    const payload = {
      ok: true,
      season: season && season.id > 0
        ? { number: season.number, startedAt: season.startsAt, key: season.key, name: season.name, label: season.label, endsAt: season.endsAt }
        : null,
      totalPlayers,
      activeToday,
      linkedAccounts,
      puzzle: {
        date,
        available: Boolean(puzzle?.generatedAt),
        generatedAt: puzzle?.generatedAt ?? null,
        building: puzzle?.panorama.building ?? null,
        nextAt: nextUtcMidnight().toISOString(),
      },
    }

    cache = { at: Date.now(), payload }
    return NextResponse.json(payload)
  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}
