import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { defaultLabel, labelAreas, lockLinks, validateLink } from '@/lib/panoramaLinks'
import { reverseKind } from '@/lib/panoramaLinkTypes'
import { guard, idSchema, invalid, kindSchema, labelSchema, readJson } from '../guard'

export const dynamic = 'force-dynamic'

/**
 * Accept suggestions: many links in one transaction. Each item is checked
 * again here, so a stale or hand-made list cannot store a link through a wall
 * (forcing one stays a single, explained POST to the collection). Pairs that
 * are already linked either way, or repeated in the list, are skipped and
 * reported, never doubled.
 *
 *   POST { items: [{ fromId, toId, kind, label?, labelBack?, bidirectional? }] }
 *   ->   { created, skipped: [{ fromId, toId, reason }] }
 */

const MAX_ITEMS = 400

const bodySchema = z.object({
  items: z
    .array(
      z.object({
        fromId: idSchema,
        toId: idSchema,
        kind: kindSchema,
        label: labelSchema.optional(),
        labelBack: labelSchema.optional(),
        bidirectional: z.boolean().default(true),
      }),
    )
    .min(1)
    .max(MAX_ITEMS),
})

const pairKey = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`)

export async function POST(request: Request) {
  const g = await guard(request, true)
  if ('response' in g) return g.response

  const parsed = bodySchema.safeParse(await readJson(request))
  if (!parsed.success) return invalid(parsed.error.issues)
  const { items } = parsed.data

  const ids = [...new Set(items.flatMap((i) => [i.fromId, i.toId]))]
  const [ends, areas] = await Promise.all([
    prisma.panorama.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, building: true, floor: true, x: true, y: true },
    }),
    labelAreas(),
  ])
  const byId = new Map(ends.map((p) => [p.id, p]))

  const skipped: Array<{ fromId: number; toId: number; reason: string }> = []
  const ready: Array<{
    fromId: number
    toId: number
    kind: string
    label: string
    labelBack: string
    bidirectional: boolean
    createdById: number | null
  }> = []
  const seen = new Set<string>()
  for (const item of items) {
    const from = byId.get(item.fromId)
    const to = byId.get(item.toId)
    if (!from || !to) {
      skipped.push({ fromId: item.fromId, toId: item.toId, reason: 'NOT_FOUND' })
      continue
    }
    const check = validateLink(item.kind, from, to, null)
    if (!check.ok) {
      skipped.push({ fromId: item.fromId, toId: item.toId, reason: check.code })
      continue
    }
    const key = pairKey(from.id, to.id)
    if (seen.has(key)) {
      skipped.push({ fromId: item.fromId, toId: item.toId, reason: 'DUPLICATE' })
      continue
    }
    seen.add(key)
    ready.push({
      fromId: from.id,
      toId: to.id,
      kind: item.kind,
      label: item.label || defaultLabel(item.kind, to, areas),
      labelBack: item.labelBack || defaultLabel(reverseKind(item.kind), from, areas),
      bidirectional: item.bidirectional,
      createdById: g.userId || null,
    })
  }

  const created = await prisma.$transaction(async (tx) => {
    await lockLinks(tx)
    if (ready.length === 0) return 0
    const readyIds = [...new Set(ready.flatMap((r) => [r.fromId, r.toId]))]
    const stored = await tx.panoramaLink.findMany({
      where: { fromId: { in: readyIds }, toId: { in: readyIds } },
      select: { fromId: true, toId: true },
    })
    const taken = new Set(stored.map((s) => pairKey(s.fromId, s.toId)))
    const fresh = ready.filter((r) => {
      if (!taken.has(pairKey(r.fromId, r.toId))) return true
      skipped.push({ fromId: r.fromId, toId: r.toId, reason: 'EXISTS' })
      return false
    })
    if (fresh.length === 0) return 0
    const res = await tx.panoramaLink.createMany({ data: fresh, skipDuplicates: true })
    return res.count
  })

  return NextResponse.json({ created, skipped })
}
