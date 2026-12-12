import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { crossesWall, defaultLabel, labelAreas, stairsKindFor, validateLink } from '@/lib/panoramaLinks'
import { reverseKind, type LinkKind } from '@/lib/panoramaLinkTypes'
import { guard, invalid, kindSchema } from '../guard'

export const dynamic = 'force-dynamic'

/**
 * What a new link between two panoramas would be, before it is saved: the
 * kind, the suggested labels both ways, whether the line crosses a wall and
 * whether the rules allow it. The tool calls it when the second panorama is
 * tapped, so the form opens prefilled. The plan geometry is server only,
 * which is why this is a request and not a client computation.
 *
 *   GET ?fromId=1&toId=2[&kind=walk]
 */

const query = z.object({
  fromId: z.coerce.number().int().positive(),
  toId: z.coerce.number().int().positive(),
  kind: kindSchema.optional(),
})

export async function GET(request: Request) {
  const g = await guard(request, false)
  if ('response' in g) return g.response

  const url = new URL(request.url)
  const parsed = query.safeParse({
    fromId: url.searchParams.get('fromId'),
    toId: url.searchParams.get('toId'),
    kind: url.searchParams.get('kind') || undefined,
  })
  if (!parsed.success) return invalid(parsed.error.issues)
  const { fromId, toId } = parsed.data

  const [ends, areas, pair] = await Promise.all([
    prisma.panorama.findMany({
      where: { id: { in: [fromId, toId] } },
      select: { id: true, name: true, building: true, floor: true, x: true, y: true },
    }),
    labelAreas(),
    prisma.panoramaLink.findFirst({
      where: { OR: [{ fromId, toId }, { fromId: toId, toId: fromId }] },
      select: { id: true },
    }),
  ])
  const from = ends.find((p) => p.id === fromId)
  const to = ends.find((p) => p.id === toId)
  if (!from || !to) return NextResponse.json({ error: 'NOT_FOUND', message: 'Nie ma takiej panoramy.' }, { status: 404 })

  const kind: LinkKind = parsed.data.kind ?? stairsKindFor(from, to) ?? 'walk'
  const check = validateLink(kind, from, to, null)
  return NextResponse.json({
    kind,
    label: defaultLabel(kind, to, areas),
    labelBack: defaultLabel(reverseKind(kind), from, areas),
    crossesWall: crossesWall(from, to),
    distance: Math.round(Math.hypot(to.x - from.x, to.y - from.y)),
    existingId: pair?.id ?? null,
    ok: check.ok,
    code: check.ok ? null : check.code,
    message: check.ok ? null : check.message,
  })
}
