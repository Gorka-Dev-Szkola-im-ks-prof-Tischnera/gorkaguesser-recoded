import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { VECTOR_PLAN_BUILDING } from '@/lib/floorPlanMeta'
import {
  defaultLabel,
  findPair,
  labelAreas,
  linkById,
  linkCoverage,
  linkPanoramas,
  linksForBuilding,
  lockLinks,
  stairsKindFor,
  validateLink,
} from '@/lib/panoramaLinks'
import { reverseKind, type LinkKind } from '@/lib/panoramaLinkTypes'
import {
  forceReasonSchema,
  guard,
  idSchema,
  invalid,
  kindSchema,
  labelSchema,
  pitchSchema,
  readJson,
  yawSchema,
} from './guard'

export const dynamic = 'force-dynamic'

/**
 * The walk graph of Eksploruj, for the "Połączenia" tool in /admin/lern-map.
 *
 *   GET   ?building=WF-1&floor=2&scope=explore|all
 *         every panorama of the building (placed or not), the links (only
 *         those with an end on `floor` when it is given) and how many
 *         panoramas in scope have no link yet
 *   POST  one new link; 409 when the pair is already linked either way,
 *         422 when the rule says no (a walk through a wall needs forceReason)
 */

const scopeSchema = z.enum(['explore', 'all']).default('explore')

export async function GET(request: Request) {
  const g = await guard(request, false)
  if ('response' in g) return g.response

  const url = new URL(request.url)
  const building = url.searchParams.get('building') || VECTOR_PLAN_BUILDING
  const floorParam = url.searchParams.get('floor')
  const floor = floorParam ? Number(floorParam) : null
  if (floor !== null && !(Number.isInteger(floor) && floor >= 1 && floor <= 5)) return invalid()
  const scope = scopeSchema.safeParse(url.searchParams.get('scope') ?? undefined)
  if (!scope.success) return invalid(scope.error.issues)

  const [panoramas, links] = await Promise.all([linkPanoramas(building), linksForBuilding(building)])
  const inScope = scope.data === 'explore' ? panoramas.filter((p) => p.isActive && p.showInExplore) : panoramas
  const floorOf = new Map(panoramas.map((p) => [p.id, p.floor]))
  const shown = floor === null ? links : links.filter((l) => floorOf.get(l.fromId) === floor || floorOf.get(l.toId) === floor)

  return NextResponse.json({
    building,
    floor,
    scope: scope.data,
    panoramas,
    links: shown,
    coverage: linkCoverage(inScope, links),
  })
}

const createSchema = z.object({
  fromId: idSchema,
  toId: idSchema,
  kind: kindSchema.optional(),
  label: labelSchema.optional(),
  labelBack: labelSchema.optional(),
  bidirectional: z.boolean().default(true),
  yaw: yawSchema.nullable().optional(),
  pitch: pitchSchema.nullable().optional(),
  yawBack: yawSchema.nullable().optional(),
  pitchBack: pitchSchema.nullable().optional(),
  forceReason: forceReasonSchema.optional(),
})

export async function POST(request: Request) {
  const g = await guard(request, true)
  if ('response' in g) return g.response

  const parsed = createSchema.safeParse(await readJson(request))
  if (!parsed.success) return invalid(parsed.error.issues)
  const input = parsed.data

  const [ends, areas] = await Promise.all([
    prisma.panorama.findMany({
      where: { id: { in: [input.fromId, input.toId] } },
      select: { id: true, name: true, building: true, floor: true, x: true, y: true },
    }),
    labelAreas(),
  ])
  const from = ends.find((p) => p.id === input.fromId)
  const to = ends.find((p) => p.id === input.toId)
  if (!from || !to) return NextResponse.json({ error: 'NOT_FOUND', message: 'Nie ma takiej panoramy.' }, { status: 404 })

  // Without a kind: a walk on one floor, the matching stairs between floors.
  const kind: LinkKind = input.kind ?? stairsKindFor(from, to) ?? 'walk'
  const check = validateLink(kind, from, to, input.forceReason)
  if (!check.ok) return NextResponse.json({ error: check.code, message: check.message }, { status: 422 })

  const result = await prisma.$transaction(async (tx) => {
    await lockLinks(tx)
    const pair = await findPair(tx, from.id, to.id)
    if (pair) return { exists: pair.id } as const
    const row = await tx.panoramaLink.create({
      data: {
        fromId: from.id,
        toId: to.id,
        kind,
        label: input.label || defaultLabel(kind, to, areas),
        labelBack: input.labelBack || defaultLabel(reverseKind(kind), from, areas),
        bidirectional: input.bidirectional,
        yaw: input.yaw ?? null,
        pitch: input.pitch ?? null,
        yawBack: input.yawBack ?? null,
        pitchBack: input.pitchBack ?? null,
        // Only a link that really crosses a wall keeps its reason.
        forceReason: check.crossesWall ? (input.forceReason ?? '').trim() : null,
        createdById: g.userId || null,
      },
      select: { id: true },
    })
    return { link: await linkById(row.id, tx) } as const
  })

  if ('exists' in result) {
    return NextResponse.json(
      { error: 'EXISTS', linkId: result.exists, message: 'Te panoramy są już połączone. Edytuj istniejące połączenie.' },
      { status: 409 },
    )
  }
  return NextResponse.json({ link: result.link })
}
