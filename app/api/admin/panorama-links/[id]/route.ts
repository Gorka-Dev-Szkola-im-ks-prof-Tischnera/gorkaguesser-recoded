import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { linkById, lockLinks, validateLink } from '@/lib/panoramaLinks'
import { isLinkKind, reverseKind, type LinkKind } from '@/lib/panoramaLinkTypes'
import { forceReasonSchema, guard, invalid, kindSchema, labelSchema, pitchSchema, readJson, yawSchema } from '../guard'

export const dynamic = 'force-dynamic'

/**
 * One link of the walk graph.
 *
 *   PATCH   label, labelBack, kind, yaw/pitch (and the way back's), forceReason,
 *           and `direction`: 'both' (A to B and back), 'forward' (A to B only)
 *           or 'backward' (B to A only: the ends, labels and positions swap)
 *   DELETE  removes it; the panoramas fall back to automatic arrows if it was
 *           their last link
 */

async function idFrom(params: Promise<{ id: string }>): Promise<number | null> {
  const { id } = await params
  const n = Number(id)
  return Number.isInteger(n) && n > 0 ? n : null
}

const patchSchema = z.object({
  label: labelSchema.optional(),
  labelBack: labelSchema.optional(),
  kind: kindSchema.optional(),
  yaw: yawSchema.nullable().optional(),
  pitch: pitchSchema.nullable().optional(),
  yawBack: yawSchema.nullable().optional(),
  pitchBack: pitchSchema.nullable().optional(),
  forceReason: forceReasonSchema.optional(),
  direction: z.enum(['both', 'forward', 'backward']).optional(),
})

const END = { id: true, name: true, building: true, floor: true, x: true, y: true } as const

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard(request, true)
  if ('response' in g) return g.response
  const id = await idFrom(params)
  if (id === null) return invalid()

  const parsed = patchSchema.safeParse(await readJson(request))
  if (!parsed.success) return invalid(parsed.error.issues)
  const input = parsed.data

  const result = await prisma.$transaction(async (tx) => {
    await lockLinks(tx)
    const row = await tx.panoramaLink.findUnique({ where: { id }, include: { from: { select: END }, to: { select: END } } })
    if (!row) return { status: 404 as const }

    const storedKind: LinkKind = isLinkKind(row.kind) ? row.kind : 'walk'
    const swap = input.direction === 'backward'
    // The kind as asked, seen from the stored `from`; a swap then turns it round.
    const askedKind = input.kind ?? storedKind
    const kind = swap ? reverseKind(askedKind) : askedKind
    const from = swap ? row.to : row.from
    const to = swap ? row.from : row.to

    const reason = input.forceReason !== undefined ? input.forceReason : row.forceReason
    const check = validateLink(kind, from, to, reason)
    if (!check.ok) return { status: 422 as const, code: check.code, message: check.message }

    const label = input.label ?? row.label
    const labelBack = input.labelBack ?? row.labelBack
    const yaw = input.yaw !== undefined ? input.yaw : row.yaw
    const pitch = input.pitch !== undefined ? input.pitch : row.pitch
    const yawBack = input.yawBack !== undefined ? input.yawBack : row.yawBack
    const pitchBack = input.pitchBack !== undefined ? input.pitchBack : row.pitchBack

    await tx.panoramaLink.update({
      where: { id },
      data: {
        fromId: from.id,
        toId: to.id,
        kind,
        label: swap ? labelBack : label,
        labelBack: swap ? label : labelBack,
        yaw: swap ? yawBack : yaw,
        pitch: swap ? pitchBack : pitch,
        yawBack: swap ? yaw : yawBack,
        pitchBack: swap ? pitch : pitchBack,
        bidirectional: input.direction ? input.direction === 'both' : row.bidirectional,
        forceReason: check.crossesWall ? (reason ?? '').trim() : null,
      },
    })
    return { status: 200 as const, link: await linkById(id, tx) }
  })

  if (result.status === 404) return NextResponse.json({ error: 'NOT_FOUND', message: 'Nie ma takiego połączenia.' }, { status: 404 })
  if (result.status === 422) return NextResponse.json({ error: result.code, message: result.message }, { status: 422 })
  return NextResponse.json({ link: result.link })
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const g = await guard(request, true)
  if ('response' in g) return g.response
  const id = await idFrom(params)
  if (id === null) return invalid()

  const { count } = await prisma.panoramaLink.deleteMany({ where: { id } })
  if (count === 0) return NextResponse.json({ error: 'NOT_FOUND', message: 'Nie ma takiego połączenia.' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
