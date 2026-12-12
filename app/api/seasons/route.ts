import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { seasonLabel } from '@/lib/seasonPass'

export const dynamic = 'force-dynamic'

/**
 * Seasons that have started, newest first: { id, number, key, name, label,
 * startedAt, endedAt, endsAt }. A pre-seeded future season is left out, so it
 * cannot show up early in the leaderboard archive.
 */
export async function GET() {
  const seasons = await prisma.season.findMany({
    where: { startsAt: { lte: new Date() } },
    orderBy: { number: 'desc' },
    select: { id: true, number: true, key: true, name: true, startedAt: true, endedAt: true, endsAt: true },
  })
  return NextResponse.json(seasons.map((s) => ({ ...s, label: seasonLabel(s.name || String(s.number)) })))
}
