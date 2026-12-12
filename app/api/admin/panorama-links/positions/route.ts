import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { guard, idSchema, invalid, pitchSchema, readJson, yawSchema } from '../guard'

export const dynamic = 'force-dynamic'

/**
 * The hotspot editor's save: where each arrow sits inside one panorama.
 *
 *   POST { panoramaId, arrows: [{ linkId, yaw, pitch }] }
 *
 * `yaw`/`pitch` null puts the arrow back on the computed spot (plan bearing
 * plus the panorama's northYaw). The server picks the side: a link that
 * starts here stores yaw/pitch, the way back of a bidirectional link that
 * ends here stores yawBack/pitchBack. A link that does not draw an arrow in
 * this panorama is refused, and nothing is written unless every arrow is
 * valid (one transaction).
 */

const bodySchema = z.object({
  panoramaId: idSchema,
  arrows: z
    .array(
      z.object({
        linkId: idSchema,
        yaw: yawSchema.nullable(),
        pitch: pitchSchema.nullable(),
      }),
    )
    .min(1)
    .max(24),
})

export async function POST(request: Request) {
  const g = await guard(request, true)
  if ('response' in g) return g.response

  const parsed = bodySchema.safeParse(await readJson(request))
  if (!parsed.success) return invalid(parsed.error.issues)
  const { panoramaId, arrows } = parsed.data

  const rows = await prisma.panoramaLink.findMany({
    where: { id: { in: arrows.map((a) => a.linkId) } },
    select: { id: true, fromId: true, toId: true, bidirectional: true },
  })
  const byId = new Map(rows.map((r) => [r.id, r]))
  const writes = []
  for (const a of arrows) {
    const row = byId.get(a.linkId)
    if (!row) return NextResponse.json({ error: 'NOT_FOUND', message: 'Nie ma takiego połączenia.' }, { status: 404 })
    // A yaw without a pitch keeps the arrow on the floor; a pitch alone means nothing.
    const yaw = a.yaw
    const pitch = a.yaw === null ? null : a.pitch
    if (row.fromId === panoramaId) {
      writes.push(prisma.panoramaLink.update({ where: { id: row.id }, data: { yaw, pitch } }))
    } else if (row.toId === panoramaId && row.bidirectional) {
      writes.push(prisma.panoramaLink.update({ where: { id: row.id }, data: { yawBack: yaw, pitchBack: pitch } }))
    } else {
      return NextResponse.json(
        { error: 'NOT_HERE', message: 'To połączenie nie ma strzałki w tej panoramie.' },
        { status: 422 },
      )
    }
  }
  await prisma.$transaction(writes)
  return NextResponse.json({ ok: true, saved: writes.length })
}
