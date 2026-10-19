import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdmin } from '@/lib/adminAuth'
import { prisma } from '@/lib/prisma'
import { clanSeasonTotals, clanSlug, currentClanSeason, ensureClanTrack } from '@/lib/clans'

export const dynamic = 'force-dynamic'

const HEX = /^#[0-9a-fA-F]{6}$/

/** Every class, archived ones included, with this season's numbers. */
export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const season = await currentClanSeason()
  const [clans, totals, counts] = await Promise.all([
    prisma.clan.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, slug: true, name: true, color: true, motto: true, isActive: true, _count: { select: { rewards: true } } },
    }),
    clanSeasonTotals(season),
    prisma.clanMembership.groupBy({ by: ['clanId'], _count: { _all: true } }),
  ])
  const countBy = new Map(counts.map((c) => [c.clanId, c._count._all]))
  return NextResponse.json({
    season,
    clans: clans.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      color: c.color,
      motto: c.motto,
      isActive: c.isActive,
      tiers: c._count.rewards,
      members: countBy.get(c.id) ?? 0,
      points: totals.get(c.id) ?? 0,
    })),
  })
}

const createSchema = z.object({
  name: z.string().trim().min(1).max(12),
  color: z.string().regex(HEX).default('#FF3D9A'),
  motto: z.string().trim().max(80).default(''),
})

/** Add a class. Its ten-tier pass is generated on the spot. */
export async function POST(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const parsed = createSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Nazwa 1-12 znaków, kolor w formacie #RRGGBB' }, { status: 400 })

  const slug = clanSlug(parsed.data.name)
  if (!slug) return NextResponse.json({ error: 'Nazwa musi zawierać litery albo cyfry' }, { status: 400 })

  const clash = await prisma.clan.findFirst({ where: { OR: [{ slug }, { name: parsed.data.name }] }, select: { id: true } })
  if (clash) return NextResponse.json({ error: 'Taka klasa już istnieje' }, { status: 409 })

  const clan = await prisma.clan.create({
    data: { slug, name: parsed.data.name, color: parsed.data.color, motto: parsed.data.motto },
    select: { id: true, name: true, slug: true },
  })
  await ensureClanTrack(clan)
  return NextResponse.json({ ok: true, clan })
}
