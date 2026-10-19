import { NextResponse } from 'next/server'
import { requireAdminOrMod } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'
import { altSuspects } from '@/lib/altLinks'
import type { BotSignal } from '@/lib/botSignals'

export const dynamic = 'force-dynamic'

/** Everything the moderator's anti-cheat tab shows, in one read. */
export async function GET() {
  if (!(await requireAdminOrMod())) return NextResponse.json({ error: 'Brak dostępu' }, { status: 403 })

  const [flags, suspects, links] = await Promise.all([
    prisma.botFlag.findMany({
      where: { status: 'open' },
      orderBy: [{ severity: 'asc' }, { lastSeenAt: 'desc' }],
      take: 100,
      select: {
        id: true, severity: true, signals: true, hits: true, createdAt: true, lastSeenAt: true,
        user: {
          select: {
            id: true, username: true, isBanned: true, gamesPlayed: true, createdAt: true,
            clanMembership: { select: { clan: { select: { name: true } } } },
          },
        },
      },
    }),
    altSuspects(),
    prisma.altLink.findMany({
      orderBy: { updatedAt: 'desc' },
      take: 100,
      select: {
        id: true, status: true, note: true, updatedAt: true,
        userA: { select: { id: true, username: true, isBanned: true } },
        userB: { select: { id: true, username: true, isBanned: true } },
      },
    }),
  ])

  return NextResponse.json({
    flags: flags.map((f) => ({
      id: f.id,
      severity: f.severity,
      hits: f.hits,
      createdAt: f.createdAt.toISOString(),
      lastSeenAt: f.lastSeenAt.toISOString(),
      signals: (Array.isArray(f.signals) ? (f.signals as unknown as BotSignal[]) : []).slice(-6).reverse(),
      user: {
        id: f.user.id,
        username: f.user.username,
        isBanned: f.user.isBanned,
        gamesPlayed: f.user.gamesPlayed,
        createdAt: f.user.createdAt.toISOString(),
        clan: f.user.clanMembership?.clan.name ?? null,
      },
    })),
    suspects,
    links: links.map((l) => ({
      id: l.id,
      status: l.status,
      note: l.note,
      updatedAt: l.updatedAt.toISOString(),
      a: l.userA,
      b: l.userB,
    })),
  })
}
